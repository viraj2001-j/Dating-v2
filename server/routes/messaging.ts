import { Router } from 'express';
import { query, withTransaction } from '../db/pool.ts';
import { requireAuth, type AuthedRequest } from '../lib/auth.ts';
import { checkRateLimit, isValidUuid } from '../lib/security.ts';
import { messageCreateSchema } from '../lib/validation.ts';

const router = Router();

// List authorized match conversations with unread counts
router.get('/conversations', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const result = await query(
      `SELECT
         c.id AS conversation_id,
         c.type,
         c.match_id,
         c.updated_at,
         m.status AS match_status,
         u.id AS partner_id,
         p.display_name AS partner_name,
         p.show_online_status,
         p.show_read_receipts,
         up.last_heartbeat_at,
         (SELECT ph.id FROM user_photos ph WHERE ph.user_id = u.id ORDER BY ph.is_primary DESC, ph.sort_order ASC LIMIT 1) AS partner_photo_id,
         (SELECT msg.content FROM messages msg WHERE msg.conversation_id = c.id AND msg.is_deleted = FALSE ORDER BY msg.created_at DESC LIMIT 1) AS last_message,
         (SELECT msg.created_at FROM messages msg WHERE msg.conversation_id = c.id AND msg.is_deleted = FALSE ORDER BY msg.created_at DESC LIMIT 1) AS last_message_at,
         (SELECT COUNT(*)::int FROM messages msg
          WHERE msg.conversation_id = c.id
            AND msg.sender_id <> $1
            AND msg.is_deleted = FALSE
            AND (my_cp.last_read_at IS NULL OR msg.created_at > my_cp.last_read_at)) AS unread_count
       FROM conversations c
       INNER JOIN conversation_participants my_cp ON my_cp.conversation_id = c.id AND my_cp.user_id = $1
       INNER JOIN conversation_participants other_cp ON other_cp.conversation_id = c.id AND other_cp.user_id <> $1
       INNER JOIN users u ON u.id = other_cp.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       LEFT JOIN matches m ON m.id = c.match_id
       LEFT JOIN user_presence up ON up.user_id = u.id
       WHERE c.type = 'MATCH'
         AND m.status = 'ACTIVE'
         AND NOT EXISTS (
           SELECT 1 FROM user_blocks b
           WHERE (b.blocker_id = $1 AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = $1)
         )
       ORDER BY COALESCE(
         (SELECT msg.created_at FROM messages msg WHERE msg.conversation_id = c.id ORDER BY msg.created_at DESC LIMIT 1),
         c.updated_at
       ) DESC`,
      [uid]
    );

    res.json({
      conversations: result.rows.map((r) => ({
        conversation_id: r.conversation_id,
        match_id: r.match_id,
        partner: {
          id: r.partner_id,
          display_name: r.partner_name || 'Member',
          primary_photo_id: r.partner_photo_id,
          is_online:
            r.show_online_status &&
            r.last_heartbeat_at &&
            Date.now() - new Date(r.last_heartbeat_at).getTime() < 3 * 60_000,
        },
        last_message: r.last_message,
        last_message_at: r.last_message_at,
        unread_count: r.unread_count,
      })),
    });
  } catch (err) {
    console.error('[conversations] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load conversations.' });
  }
});

async function verifyConversationAccess(conversationId: string, userId: string): Promise<{
  ok: boolean;
  status?: number;
  error?: string;
  partnerId?: string;
  type?: string;
}> {
  const res = await query(
    `SELECT c.id, c.type, c.match_id, c.random_session_id,
            m.status AS match_status, rs.status AS random_status,
            other_cp.user_id AS partner_id
     FROM conversations c
     INNER JOIN conversation_participants my_cp ON my_cp.conversation_id = c.id AND my_cp.user_id = $2
     INNER JOIN conversation_participants other_cp ON other_cp.conversation_id = c.id AND other_cp.user_id <> $2
     LEFT JOIN matches m ON m.id = c.match_id
     LEFT JOIN random_chat_sessions rs ON rs.id = c.random_session_id
     WHERE c.id = $1
     LIMIT 1`,
    [conversationId, userId]
  );
  const row = res.rows[0];
  if (!row) return { ok: false, status: 404, error: 'Conversation not found.' };

  const blocked = await query(
    `SELECT 1 FROM user_blocks
     WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`,
    [userId, row.partner_id]
  );
  if (blocked.rowCount && blocked.rowCount > 0) {
    return { ok: false, status: 403, error: 'Conversation is unavailable.' };
  }

  if (row.type === 'MATCH' && row.match_status !== 'ACTIVE') {
    return { ok: false, status: 403, error: 'This match is no longer active.' };
  }

  return { ok: true, partnerId: row.partner_id, type: row.type };
}

// Cursor-based message fetch (for efficient polling without fetching full history)
router.get('/conversations/:id/messages', requireAuth, async (req: AuthedRequest, res) => {
  const conversationId = req.params.id;
  if (!isValidUuid(conversationId)) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  try {
    const uid = req.user!.id;
    const access = await verifyConversationAccess(conversationId, uid);
    if (!access.ok) {
      res.status(access.status || 403).json({ error: access.error });
      return;
    }

    const after = typeof req.query.after === 'string' && req.query.after ? req.query.after : null;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    let messagesRes;
    if (after) {
      messagesRes = await query(
        `SELECT id, conversation_id, sender_id, content, is_deleted, created_at
         FROM messages
         WHERE conversation_id = $1 AND created_at > $2::timestamptz
         ORDER BY created_at ASC, id ASC
         LIMIT $3`,
        [conversationId, after, limit]
      );
    } else {
      messagesRes = await query(
        `SELECT * FROM (
           SELECT id, conversation_id, sender_id, content, is_deleted, created_at
           FROM messages
           WHERE conversation_id = $1
           ORDER BY created_at DESC, id DESC
           LIMIT $2
         ) sub ORDER BY created_at ASC, id ASC`,
        [conversationId, limit]
      );
    }

    // Update read cursor and fetch partner typing / read receipt
    await query(
      `UPDATE conversation_participants SET last_read_at = NOW() WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, uid]
    );
    const partnerState = await query(
      `SELECT cp.last_read_at, cp.typing_at, p.show_read_receipts
       FROM conversation_participants cp
       LEFT JOIN user_profiles p ON p.user_id = cp.user_id
       WHERE cp.conversation_id = $1 AND cp.user_id = $2`,
      [conversationId, access.partnerId]
    );
    const ps = partnerState.rows[0];
    const partnerTyping = ps?.typing_at && Date.now() - new Date(ps.typing_at).getTime() < 5000;

    res.json({
      messages: messagesRes.rows.map((m) => ({
        ...m,
        content: m.is_deleted ? '' : m.content,
      })),
      partnerTyping: Boolean(partnerTyping),
      partnerLastReadAt: ps?.show_read_receipts ? ps.last_read_at : null,
    });
  } catch (err) {
    console.error('[messages/list] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to fetch messages.' });
  }
});

router.post('/conversations/:id/messages', requireAuth, async (req: AuthedRequest, res) => {
  const conversationId = req.params.id;
  if (!isValidUuid(conversationId)) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  if (!checkRateLimit(`msg:${req.user!.id}`, 40, 60_000)) {
    res.status(429).json({ error: 'You are sending messages too quickly.' });
    return;
  }

  const parsed = messageCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Message cannot be empty.' });
    return;
  }

  try {
    const uid = req.user!.id;
    const access = await verifyConversationAccess(conversationId, uid);
    if (!access.ok) {
      res.status(access.status || 403).json({ error: access.error });
      return;
    }

    const message = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO messages (conversation_id, sender_id, content)
         VALUES ($1, $2, $3)
         RETURNING id, conversation_id, sender_id, content, is_deleted, created_at`,
        [conversationId, uid, parsed.data.content]
      );
      await client.query(`UPDATE conversations SET updated_at = NOW() WHERE id = $1`, [conversationId]);
      await client.query(
        `UPDATE conversation_participants SET last_read_at = NOW(), typing_at = NULL WHERE conversation_id = $1 AND user_id = $2`,
        [conversationId, uid]
      );
      if (access.type === 'MATCH' && access.partnerId) {
        await client.query(
          `INSERT INTO notifications (user_id, type, title, body, metadata)
           VALUES ($1, 'MESSAGE', 'New private message', $2, $3::jsonb)`,
          [
            access.partnerId,
            `${req.user!.display_name || 'A match'} sent you a message.`,
            JSON.stringify({ conversationId }),
          ]
        );
      }
      return ins.rows[0];
    });

    res.status(201).json({ message });
  } catch (err) {
    console.error('[messages/send] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to send message.' });
  }
});

router.delete('/conversations/:id/messages/:messageId', requireAuth, async (req: AuthedRequest, res) => {
  const { id, messageId } = req.params;
  if (!isValidUuid(id) || !isValidUuid(messageId)) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  const updated = await query(
    `UPDATE messages SET is_deleted = TRUE, deleted_at = NOW(), content = ''
     WHERE id = $1 AND conversation_id = $2 AND sender_id = $3
     RETURNING id`,
    [messageId, id, req.user!.id]
  );
  if (!updated.rows[0]) {
    res.status(404).json({ error: 'Message not found or unauthorized.' });
    return;
  }
  res.json({ ok: true });
});

router.post('/conversations/:id/typing', requireAuth, async (req: AuthedRequest, res) => {
  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).end();
    return;
  }
  await query(
    `UPDATE conversation_participants SET typing_at = NOW() WHERE conversation_id = $1 AND user_id = $2`,
    [id, req.user!.id]
  );
  res.json({ ok: true });
});

export default router;
