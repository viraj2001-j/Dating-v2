import { Router } from 'express';
import { query, withTransaction } from '../db/pool.ts';
import { requireAuth, type AuthedRequest } from '../lib/auth.ts';
import {
  buildSharedSignals,
  calculateAge,
  isValidUuid,
  normalizeUserPair,
} from '../lib/security.ts';
import { swipeSchema } from '../lib/validation.ts';

const router = Router();

// SQL-backed Discovery feed — real active adult members only, zero fabricated accounts
router.get('/discovery', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const minAge = Math.max(18, Math.min(99, Number(req.query.minAge) || 18));
    const maxAge = Math.max(minAge, Math.min(99, Number(req.query.maxAge) || 80));
    const provinceId = req.query.provinceId ? Number(req.query.provinceId) : null;
    const districtId = req.query.districtId ? Number(req.query.districtId) : null;
    const countryCode = typeof req.query.countryCode === 'string' && req.query.countryCode.trim()
      ? req.query.countryCode.trim().toUpperCase()
      : null;
    const intention = typeof req.query.intention === 'string' && req.query.intention.trim()
      ? req.query.intention.trim().toUpperCase()
      : null;
    const language = typeof req.query.language === 'string' && req.query.language.trim()
      ? req.query.language.trim().toLowerCase()
      : null;
    const interest = typeof req.query.interest === 'string' && req.query.interest.trim()
      ? req.query.interest.trim().toLowerCase()
      : null;
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 18));

    const myRes = await query<{
      languages: string[];
      interests: string[];
      relationship_intention: string;
      province_id: number | null;
      district_id: number | null;
      country_code: string;
    }>(`SELECT languages, interests, relationship_intention, province_id, district_id, country_code FROM user_profiles WHERE user_id = $1`, [uid]);
    const myProfile = myRes.rows[0];

    const params: unknown[] = [uid, minAge, maxAge, limit];
    const clauses: string[] = [
      `u.id <> $1`,
      `u.status = 'ACTIVE'`,
      `u.role = 'USER'`,
      `p.is_paused = FALSE`,
      `p.show_in_discovery = TRUE`,
      `p.show_profile_publicly = TRUE`,
      `DATE_PART('year', AGE(u.date_of_birth)) BETWEEN $2 AND $3`,
      // Exclude blocked in either direction
      `NOT EXISTS (
        SELECT 1 FROM user_blocks b
        WHERE (b.blocker_id = $1 AND b.blocked_id = u.id)
           OR (b.blocker_id = u.id AND b.blocked_id = $1)
      )`,
      // Exclude already swiped
      `NOT EXISTS (
        SELECT 1 FROM user_swipes s
        WHERE s.swiper_id = $1 AND s.target_id = u.id
      )`,
    ];

    if (provinceId && Number.isInteger(provinceId)) {
      params.push(provinceId);
      clauses.push(`p.province_id = $${params.length}`);
    }
    if (districtId && Number.isInteger(districtId)) {
      params.push(districtId);
      clauses.push(`p.district_id = $${params.length}`);
    }
    if (countryCode) {
      params.push(countryCode);
      clauses.push(`p.country_code = $${params.length}`);
    }
    if (intention && ['DATING', 'FRIENDSHIP', 'SERIOUS', 'LONG_TERM', 'MARRIAGE', 'OPEN'].includes(intention)) {
      params.push(intention);
      clauses.push(`(p.relationship_intention = $${params.length} OR $${params.length} = ANY(p.preferred_connections))`);
    }
    if (language) {
      params.push(language);
      clauses.push(`$${params.length} = ANY(SELECT LOWER(x) FROM UNNEST(p.languages) x)`);
    }
    if (interest) {
      params.push(interest);
      clauses.push(`$${params.length} = ANY(SELECT LOWER(x) FROM UNNEST(p.interests) x)`);
    }

    const sql = `
      SELECT
        u.id,
        u.date_of_birth::text,
        p.display_name,
        p.gender,
        p.bio,
        p.profession,
        p.relationship_intention,
        p.preferred_connections,
        p.languages,
        p.interests,
        p.country_code,
        p.country_name,
        p.province_id,
        p.district_id,
        p.city,
        p.show_location,
        p.show_online_status,
        pr.name_en AS province_name,
        d.name_en AS district_name,
        up.last_heartbeat_at,
        (SELECT json_agg(json_build_object('id', ph.id, 'is_primary', ph.is_primary) ORDER BY ph.sort_order ASC)
         FROM user_photos ph WHERE ph.user_id = u.id) AS photos
      FROM users u
      INNER JOIN user_profiles p ON p.user_id = u.id
      LEFT JOIN provinces pr ON pr.id = p.province_id
      LEFT JOIN districts d ON d.id = p.district_id
      LEFT JOIN user_presence up ON up.user_id = u.id
      WHERE ${clauses.join(' AND ')}
      ORDER BY p.profile_completion_score DESC, p.updated_at DESC
      LIMIT $4
    `;

    const result = await query<{
      id: string;
      date_of_birth: string;
      display_name: string;
      gender: string;
      bio: string;
      profession: string;
      relationship_intention: string;
      preferred_connections: string[];
      languages: string[];
      interests: string[];
      country_code: string;
      country_name: string;
      province_id: number | null;
      district_id: number | null;
      city: string;
      show_location: boolean;
      show_online_status: boolean;
      province_name: string | null;
      district_name: string | null;
      last_heartbeat_at: string | null;
      photos: Array<{ id: string; is_primary: boolean }> | null;
    }>(sql, params);
    const profiles = result.rows.map((r) => ({
      id: r.id,
      display_name: r.display_name,
      age: calculateAge(r.date_of_birth),
      gender: r.gender,
      bio: r.bio,
      profession: r.profession,
      relationship_intention: r.relationship_intention,
      preferred_connections: r.preferred_connections || [],
      languages: r.languages || [],
      interests: r.interests || [],
      country_name: r.show_location ? r.country_name : null,
      province_name: r.show_location ? r.province_name : null,
      district_name: r.show_location ? r.district_name : null,
      city: r.show_location ? r.city : null,
      is_online:
        r.show_online_status &&
        r.last_heartbeat_at &&
        Date.now() - new Date(r.last_heartbeat_at).getTime() < 3 * 60_000,
      photos: r.photos || [],
      sharedSignals: myProfile ? buildSharedSignals(myProfile, r) : null,
    }));

    res.json({ profiles });
  } catch (err) {
    console.error('[discovery] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load discovery profiles.' });
  }
});

// Transactional Like / Pass with normalized-pair match creation
router.post('/discovery/swipe', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = swipeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid swipe request.' });
    return;
  }

  const uid = req.user!.id;
  const { targetId, action } = parsed.data;
  if (uid === targetId) {
    res.status(400).json({ error: 'You cannot swipe on your own profile.' });
    return;
  }

  try {
    const result = await withTransaction(async (client) => {
      const targetCheck = await client.query(
        `SELECT u.id, p.display_name
         FROM users u
         LEFT JOIN user_profiles p ON p.user_id = u.id
         WHERE u.id = $1 AND u.status = 'ACTIVE'`,
        [targetId]
      );
      if (!targetCheck.rows[0]) {
        return { error: 'Member is no longer available.', status: 404 as const };
      }

      const blockCheck = await client.query(
        `SELECT 1 FROM user_blocks
         WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`,
        [uid, targetId]
      );
      if (blockCheck.rowCount && blockCheck.rowCount > 0) {
        return { error: 'Action not allowed.', status: 403 as const };
      }

      await client.query(
        `INSERT INTO user_swipes (swiper_id, target_id, action)
         VALUES ($1, $2, $3)
         ON CONFLICT (swiper_id, target_id) DO UPDATE SET action = EXCLUDED.action, created_at = NOW()`,
        [uid, targetId, action]
      );

      let matched = false;
      let matchId: string | null = null;
      let conversationId: string | null = null;

      if (action === 'LIKE') {
        const reciprocal = await client.query(
          `SELECT 1 FROM user_swipes WHERE swiper_id = $1 AND target_id = $2 AND action = 'LIKE'`,
          [targetId, uid]
        );

        if (reciprocal.rowCount && reciprocal.rowCount > 0) {
          matched = true;
          const [lowId, highId] = normalizeUserPair(uid, targetId);
          const matchRes = await client.query<{ id: string }>(
            `INSERT INTO matches (user_low_id, user_high_id, status)
             VALUES ($1, $2, 'ACTIVE')
             ON CONFLICT (user_low_id, user_high_id)
             DO UPDATE SET status = 'ACTIVE', matched_at = NOW(), unmatched_by = NULL, unmatched_at = NULL
             RETURNING id`,
            [lowId, highId]
          );
          matchId = matchRes.rows[0].id;

          const convRes = await client.query<{ id: string }>(
            `INSERT INTO conversations (type, match_id)
             VALUES ('MATCH', $1)
             ON CONFLICT (match_id) DO UPDATE SET updated_at = NOW()
             RETURNING id`,
            [matchId]
          );
          conversationId = convRes.rows[0].id;

          await client.query(
            `INSERT INTO conversation_participants (conversation_id, user_id)
             VALUES ($1, $2), ($1, $3)
             ON CONFLICT DO NOTHING`,
            [conversationId, uid, targetId]
          );

          await client.query(
            `INSERT INTO notifications (user_id, type, title, body, metadata)
             VALUES
               ($1, 'MATCH', 'New mutual match', 'You and another member liked each other.', $3::jsonb),
               ($2, 'MATCH', 'New mutual match', 'You and another member liked each other.', $4::jsonb)`,
            [
              uid,
              targetId,
              JSON.stringify({ matchId, conversationId, memberId: targetId }),
              JSON.stringify({ matchId, conversationId, memberId: uid }),
            ]
          );
        }
      }

      return { matched, matchId, conversationId, status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({
      ok: true,
      action,
      matched: result.matched,
      matchId: result.matchId,
      conversationId: result.conversationId,
    });
  } catch (err) {
    console.error('[discovery/swipe] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to record swipe.' });
  }
});

// Likes received and sent
router.get('/likes', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const [receivedRes, sentRes] = await Promise.all([
      query(
        `SELECT u.id, u.date_of_birth::text, p.display_name, p.relationship_intention,
                p.show_location, pr.name_en AS province_name, d.name_en AS district_name,
                s.created_at AS liked_at,
                (SELECT ph.id FROM user_photos ph WHERE ph.user_id = u.id ORDER BY ph.is_primary DESC, ph.sort_order ASC LIMIT 1) AS primary_photo_id
         FROM user_swipes s
         INNER JOIN users u ON u.id = s.swiper_id
         INNER JOIN user_profiles p ON p.user_id = u.id
         LEFT JOIN provinces pr ON pr.id = p.province_id
         LEFT JOIN districts d ON d.id = p.district_id
         WHERE s.target_id = $1 AND s.action = 'LIKE' AND u.status = 'ACTIVE'
           AND NOT EXISTS (
             SELECT 1 FROM user_blocks b
             WHERE (b.blocker_id = $1 AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = $1)
           )
           AND NOT EXISTS (
             SELECT 1 FROM matches m
             WHERE m.user_low_id = LEAST($1::uuid, u.id) AND m.user_high_id = GREATEST($1::uuid, u.id) AND m.status = 'ACTIVE'
           )
         ORDER BY s.created_at DESC`,
        [uid]
      ),
      query(
        `SELECT u.id, u.date_of_birth::text, p.display_name, p.relationship_intention,
                p.show_location, pr.name_en AS province_name, d.name_en AS district_name,
                s.created_at AS liked_at,
                (SELECT ph.id FROM user_photos ph WHERE ph.user_id = u.id ORDER BY ph.is_primary DESC, ph.sort_order ASC LIMIT 1) AS primary_photo_id
         FROM user_swipes s
         INNER JOIN users u ON u.id = s.target_id
         INNER JOIN user_profiles p ON p.user_id = u.id
         LEFT JOIN provinces pr ON pr.id = p.province_id
         LEFT JOIN districts d ON d.id = p.district_id
         WHERE s.swiper_id = $1 AND s.action = 'LIKE' AND u.status = 'ACTIVE'
           AND NOT EXISTS (
             SELECT 1 FROM user_blocks b
             WHERE (b.blocker_id = $1 AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = $1)
           )
         ORDER BY s.created_at DESC`,
        [uid]
      ),
    ]);

    const mapRow = (r: Record<string, unknown>) => ({
      id: r.id,
      display_name: r.display_name,
      age: calculateAge(String(r.date_of_birth)),
      relationship_intention: r.relationship_intention,
      province_name: r.show_location ? r.province_name : null,
      district_name: r.show_location ? r.district_name : null,
      primary_photo_id: r.primary_photo_id,
      liked_at: r.liked_at,
    });

    res.json({
      received: receivedRes.rows.map(mapRow),
      sent: sentRes.rows.map(mapRow),
    });
  } catch (err) {
    console.error('[likes] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load likes.' });
  }
});

// Active mutual matches
router.get('/matches', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const result = await query(
      `SELECT
         m.id AS match_id,
         m.matched_at,
         c.id AS conversation_id,
         u.id AS member_id,
         u.date_of_birth::text,
         p.display_name,
         p.relationship_intention,
         p.show_location,
         p.show_online_status,
         d.name_en AS district_name,
         up.last_heartbeat_at,
         (SELECT ph.id FROM user_photos ph WHERE ph.user_id = u.id ORDER BY ph.is_primary DESC, ph.sort_order ASC LIMIT 1) AS primary_photo_id,
         (SELECT msg.content FROM messages msg WHERE msg.conversation_id = c.id AND msg.is_deleted = FALSE ORDER BY msg.created_at DESC LIMIT 1) AS last_message,
         (SELECT msg.created_at FROM messages msg WHERE msg.conversation_id = c.id AND msg.is_deleted = FALSE ORDER BY msg.created_at DESC LIMIT 1) AS last_message_at
       FROM matches m
       INNER JOIN users u ON u.id = CASE WHEN m.user_low_id = $1 THEN m.user_high_id ELSE m.user_low_id END
       INNER JOIN user_profiles p ON p.user_id = u.id
       LEFT JOIN districts d ON d.id = p.district_id
       LEFT JOIN conversations c ON c.match_id = m.id
       LEFT JOIN user_presence up ON up.user_id = u.id
       WHERE (m.user_low_id = $1 OR m.user_high_id = $1)
         AND m.status = 'ACTIVE'
         AND u.status = 'ACTIVE'
         AND NOT EXISTS (
           SELECT 1 FROM user_blocks b
           WHERE (b.blocker_id = $1 AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = $1)
         )
       ORDER BY COALESCE(
         (SELECT msg.created_at FROM messages msg WHERE msg.conversation_id = c.id ORDER BY msg.created_at DESC LIMIT 1),
         m.matched_at
       ) DESC`,
      [uid]
    );

    res.json({
      matches: result.rows.map((r) => ({
        match_id: r.match_id,
        conversation_id: r.conversation_id,
        matched_at: r.matched_at,
        member: {
          id: r.member_id,
          display_name: r.display_name,
          age: calculateAge(r.date_of_birth),
          relationship_intention: r.relationship_intention,
          district_name: r.show_location ? r.district_name : null,
          primary_photo_id: r.primary_photo_id,
          is_online:
            r.show_online_status &&
            r.last_heartbeat_at &&
            Date.now() - new Date(r.last_heartbeat_at).getTime() < 3 * 60_000,
        },
        last_message: r.last_message,
        last_message_at: r.last_message_at,
      })),
    });
  } catch (err) {
    console.error('[matches] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load matches.' });
  }
});

router.post('/matches/:matchId/unmatch', requireAuth, async (req: AuthedRequest, res) => {
  const matchId = req.params.matchId;
  if (!isValidUuid(matchId)) {
    res.status(400).json({ error: 'Invalid match ID.' });
    return;
  }
  const uid = req.user!.id;
  const updated = await query(
    `UPDATE matches
     SET status = 'UNMATCHED', unmatched_by = $2, unmatched_at = NOW()
     WHERE id = $1 AND (user_low_id = $2 OR user_high_id = $2) AND status = 'ACTIVE'
     RETURNING id`,
    [matchId, uid]
  );
  if (!updated.rows[0]) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  res.json({ ok: true });
});

// Blocking endpoints
router.get('/blocks', requireAuth, async (req: AuthedRequest, res) => {
  const result = await query(
    `SELECT b.blocked_id AS id, b.created_at, COALESCE(p.display_name, 'Member') AS display_name
     FROM user_blocks b
     LEFT JOIN user_profiles p ON p.user_id = b.blocked_id
     WHERE b.blocker_id = $1
     ORDER BY b.created_at DESC`,
    [req.user!.id]
  );
  res.json({ blocks: result.rows });
});

router.post('/blocks', requireAuth, async (req: AuthedRequest, res) => {
  const blockedId = req.body?.blockedId;
  if (typeof blockedId !== 'string' || !isValidUuid(blockedId) || blockedId === req.user!.id) {
    res.status(400).json({ error: 'Invalid member to block.' });
    return;
  }
  const uid = req.user!.id;
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [uid, blockedId]
    );
    const [lowId, highId] = normalizeUserPair(uid, blockedId);
    await client.query(
      `UPDATE matches SET status = 'BLOCKED' WHERE user_low_id = $1 AND user_high_id = $2`,
      [lowId, highId]
    );
    // End any active random chat session between the two
    await client.query(
      `UPDATE random_chat_sessions SET status = 'DISCONNECTED', ended_by = $1, ended_at = NOW()
       WHERE status = 'ACTIVE'
         AND ((user_a_id = $1 AND user_b_id = $2) OR (user_a_id = $2 AND user_b_id = $1))`,
      [uid, blockedId]
    );
  });
  res.json({ ok: true });
});

router.delete('/blocks/:blockedId', requireAuth, async (req: AuthedRequest, res) => {
  const blockedId = req.params.blockedId;
  if (!isValidUuid(blockedId)) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  await query(`DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2`, [
    req.user!.id,
    blockedId,
  ]);
  res.json({ ok: true });
});

export default router;
