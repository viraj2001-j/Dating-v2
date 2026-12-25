import { Router } from 'express';
import { query, withTransaction } from '../db/pool.ts';
import { requireAuth, type AuthedRequest } from '../lib/auth.ts';
import { checkRateLimit } from '../lib/security.ts';
import { messageCreateSchema } from '../lib/validation.ts';

const router = Router();

// Clean up stale queue entries older than 90 seconds without heartbeat
async function expireStaleEntries() {
  await query(
    `UPDATE random_chat_queue
     SET status = 'EXPIRED', updated_at = NOW()
     WHERE status = 'WAITING' AND last_heartbeat_at < NOW() - INTERVAL '90 seconds'`
  );
  await query(
    `UPDATE random_chat_sessions
     SET status = 'EXPIRED', ended_at = NOW()
     WHERE status = 'ACTIVE' AND last_activity_at < NOW() - INTERVAL '20 minutes'`
  );
}

router.get('/random/state', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await expireStaleEntries();
    const uid = req.user!.id;

    // Check for active session first
    const sessionRes = await query(
      `SELECT rs.id, rs.language, rs.status, rs.started_at, rs.user_a_id, rs.user_b_id,
              c.id AS conversation_id,
              p.display_name AS partner_name
       FROM random_chat_sessions rs
       INNER JOIN conversations c ON c.random_session_id = rs.id
       LEFT JOIN user_profiles p ON p.user_id = CASE WHEN rs.user_a_id = $1 THEN rs.user_b_id ELSE rs.user_a_id END
       WHERE (rs.user_a_id = $1 OR rs.user_b_id = $1) AND rs.status = 'ACTIVE'
       ORDER BY rs.started_at DESC
       LIMIT 1`,
      [uid]
    );

    if (sessionRes.rows[0]) {
      const s = sessionRes.rows[0];
      const partnerId = s.user_a_id === uid ? s.user_b_id : s.user_a_id;
      const msgsRes = await query(
        `SELECT id, sender_id, content, created_at
         FROM messages
         WHERE conversation_id = $1 AND is_deleted = FALSE
         ORDER BY created_at ASC, id ASC
         LIMIT 100`,
        [s.conversation_id]
      );
      res.json({
        state: 'ACTIVE',
        session: {
          id: s.id,
          conversationId: s.conversation_id,
          language: s.language,
          partnerId,
          partnerName: s.partner_name || 'Member',
          startedAt: s.started_at,
        },
        messages: msgsRes.rows,
      });
      return;
    }

    // Check if waiting in queue
    const queueRes = await query(
      `SELECT id, preferred_language, created_at FROM random_chat_queue
       WHERE user_id = $1 AND status = 'WAITING'
       LIMIT 1`,
      [uid]
    );

    if (queueRes.rows[0]) {
      await query(
        `UPDATE random_chat_queue SET last_heartbeat_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [queueRes.rows[0].id]
      );
      res.json({
        state: 'WAITING',
        ticket: queueRes.rows[0],
        messages: [],
      });
      return;
    }

    // Check most recently ended session (last 60s) so skipped partner sees honest update
    const lastEnded = await query(
      `SELECT id, status, ended_by, ended_at FROM random_chat_sessions
       WHERE (user_a_id = $1 OR user_b_id = $1)
         AND status IN ('SKIPPED', 'DISCONNECTED', 'EXPIRED')
         AND ended_at > NOW() - INTERVAL '60 seconds'
       ORDER BY ended_at DESC
       LIMIT 1`,
      [uid]
    );

    res.json({
      state: 'IDLE',
      lastEnded: lastEnded.rows[0] || null,
      messages: [],
    });
  } catch (err) {
    console.error('[random/state] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to check random chat status.' });
  }
});

/**
 * Atomic PostgreSQL matchmaking using SELECT ... FOR UPDATE SKIP LOCKED
 * Guarantees a waiting member can NEVER be paired simultaneously with multiple callers.
 */
router.post('/random/join', requireAuth, async (req: AuthedRequest, res) => {
  if (!checkRateLimit(`random:join:${req.user!.id}`, 15, 60_000)) {
    res.status(429).json({ error: 'Please wait briefly before searching again.' });
    return;
  }

  const langRaw = typeof req.body?.language === 'string' ? req.body.language.toLowerCase() : 'any';
  const preferredLanguage = ['any', 'en', 'si', 'ta'].includes(langRaw) ? langRaw : 'any';

  try {
    const enabled = await query(`SELECT value FROM platform_settings WHERE key = 'random_chat_enabled'`);
    if (enabled.rows[0] && enabled.rows[0].value === false) {
      res.status(403).json({ error: 'Random Chat is temporarily paused by administrators.' });
      return;
    }

    await expireStaleEntries();
    const uid = req.user!.id;

    const outcome = await withTransaction(async (client) => {
      // If user already has an active session, return it
      const activeExisting = await client.query(
        `SELECT rs.id, c.id AS conversation_id, rs.language, rs.user_a_id, rs.user_b_id
         FROM random_chat_sessions rs
         INNER JOIN conversations c ON c.random_session_id = rs.id
         WHERE (rs.user_a_id = $1 OR rs.user_b_id = $1) AND rs.status = 'ACTIVE'
         LIMIT 1`,
        [uid]
      );
      if (activeExisting.rows[0]) {
        return { matched: true, sessionId: activeExisting.rows[0].id };
      }

      // Remove any existing stale waiting ticket for self
      await client.query(
        `UPDATE random_chat_queue SET status = 'CANCELLED', updated_at = NOW()
         WHERE user_id = $1 AND status = 'WAITING'`,
        [uid]
      );

      // Atomically claim the oldest compatible waiting real member with row-level lock
      const candidateRes = await client.query<{
        id: string;
        user_id: string;
        preferred_language: string;
      }>(
        `SELECT q.id, q.user_id, q.preferred_language
         FROM random_chat_queue q
         INNER JOIN users u ON u.id = q.user_id
         WHERE q.status = 'WAITING'
           AND q.user_id <> $1
           AND u.status = 'ACTIVE'
           AND q.last_heartbeat_at > NOW() - INTERVAL '90 seconds'
           AND (
             $2 = 'any'
             OR q.preferred_language = 'any'
             OR q.preferred_language = $2
           )
           AND NOT EXISTS (
             SELECT 1 FROM user_blocks b
             WHERE (b.blocker_id = $1 AND b.blocked_id = q.user_id)
                OR (b.blocker_id = q.user_id AND b.blocked_id = $1)
           )
         ORDER BY q.created_at ASC
         LIMIT 1
         FOR UPDATE OF q SKIP LOCKED`,
        [uid, preferredLanguage]
      );

      const candidate = candidateRes.rows[0];
      if (!candidate) {
        // Honest waiting screen — no fake partners
        const ticketRes = await client.query(
          `INSERT INTO random_chat_queue (user_id, preferred_language, status, last_heartbeat_at)
           VALUES ($1, $2, 'WAITING', NOW())
           RETURNING id, preferred_language, created_at`,
          [uid, preferredLanguage]
        );
        return { matched: false, ticket: ticketRes.rows[0] };
      }

      const sessionLang =
        preferredLanguage !== 'any'
          ? preferredLanguage
          : candidate.preferred_language !== 'any'
          ? candidate.preferred_language
          : 'en';

      const sessRes = await client.query<{ id: string }>(
        `INSERT INTO random_chat_sessions (user_a_id, user_b_id, language, status)
         VALUES ($1, $2, $3, 'ACTIVE')
         RETURNING id`,
        [candidate.user_id, uid, sessionLang]
      );
      const sessionId = sessRes.rows[0].id;

      const convRes = await client.query<{ id: string }>(
        `INSERT INTO conversations (type, random_session_id)
         VALUES ('RANDOM', $1)
         RETURNING id`,
        [sessionId]
      );
      await client.query(
        `INSERT INTO conversation_participants (conversation_id, user_id)
         VALUES ($1, $2), ($1, $3)`,
        [convRes.rows[0].id, candidate.user_id, uid]
      );

      await client.query(
        `UPDATE random_chat_queue SET status = 'MATCHED', session_id = $2, updated_at = NOW()
         WHERE id = $1`,
        [candidate.id, sessionId]
      );

      return { matched: true, sessionId, conversationId: convRes.rows[0].id };
    });

    res.json({
      state: outcome.matched ? 'ACTIVE' : 'WAITING',
      ...outcome,
    });
  } catch (err) {
    console.error('[random/join] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to join matchmaking queue.' });
  }
});

router.post('/random/cancel', requireAuth, async (req: AuthedRequest, res) => {
  await query(
    `UPDATE random_chat_queue SET status = 'CANCELLED', updated_at = NOW()
     WHERE user_id = $1 AND status = 'WAITING'`,
    [req.user!.id]
  );
  res.json({ ok: true });
});

router.post('/random/skip', requireAuth, async (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  await query(
    `UPDATE random_chat_sessions
     SET status = 'SKIPPED', ended_by = $1, ended_at = NOW(), last_activity_at = NOW()
     WHERE (user_a_id = $1 OR user_b_id = $1) AND status = 'ACTIVE'`,
    [uid]
  );
  await query(
    `UPDATE random_chat_queue SET status = 'CANCELLED', updated_at = NOW()
     WHERE user_id = $1 AND status = 'WAITING'`,
    [uid]
  );
  res.json({ ok: true });
});

router.post('/random/messages', requireAuth, async (req: AuthedRequest, res) => {
  if (!checkRateLimit(`random:msg:${req.user!.id}`, 35, 60_000)) {
    res.status(429).json({ error: 'Sending too quickly.' });
    return;
  }
  const parsed = messageCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Message cannot be empty.' });
    return;
  }
  const uid = req.user!.id;
  const sessionRes = await query(
    `SELECT rs.id, c.id AS conversation_id
     FROM random_chat_sessions rs
     INNER JOIN conversations c ON c.random_session_id = rs.id
     WHERE (rs.user_a_id = $1 OR rs.user_b_id = $1) AND rs.status = 'ACTIVE'
     LIMIT 1`,
    [uid]
  );
  const sess = sessionRes.rows[0];
  if (!sess) {
    res.status(409).json({ error: 'No active Random Chat session.' });
    return;
  }
  const inserted = await query(
    `INSERT INTO messages (conversation_id, sender_id, content)
     VALUES ($1, $2, $3)
     RETURNING id, sender_id, content, created_at`,
    [sess.conversation_id, uid, parsed.data.content]
  );
  await query(`UPDATE random_chat_sessions SET last_activity_at = NOW() WHERE id = $1`, [sess.id]);
  res.status(201).json({ message: inserted.rows[0] });
});

export default router;
