import { Router } from 'express';
import { query, withTransaction } from '../db/pool.ts';
import { isStaffRole, requireAuth, type AuthedRequest } from '../lib/auth.ts';
import { checkRateLimit, isValidUuid, slugify } from '../lib/security.ts';
import { groupCreateSchema, groupPostSchema, messageCreateSchema } from '../lib/validation.ts';

const router = Router();

// --- PUBLIC CHATROOMS ---

router.get('/chatrooms', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const result = await query(
      `SELECT r.*,
              (SELECT COUNT(*)::int FROM chat_room_members rm WHERE rm.room_id = r.id AND rm.is_banned = FALSE) AS member_count,
              (SELECT COUNT(*)::int FROM chat_room_members rm
               INNER JOIN user_presence up ON up.user_id = rm.user_id
               WHERE rm.room_id = r.id AND rm.is_banned = FALSE
                 AND up.last_heartbeat_at > NOW() - INTERVAL '3 minutes') AS online_count,
              EXISTS (SELECT 1 FROM chat_room_members rm WHERE rm.room_id = r.id AND rm.user_id = $1 AND rm.is_banned = FALSE) AS is_joined,
              (SELECT rm.role FROM chat_room_members rm WHERE rm.room_id = r.id AND rm.user_id = $1) AS my_role
       FROM chat_rooms r
       WHERE r.is_active = TRUE
       ORDER BY r.category ASC, r.name_en ASC`,
      [uid]
    );
    res.json({ rooms: result.rows });
  } catch (err) {
    console.error('[chatrooms] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load chatrooms.' });
  }
});

router.post('/chatrooms/:id/join', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = req.params.id;
  if (!isValidUuid(roomId)) {
    res.status(400).json({ error: 'Invalid room ID.' });
    return;
  }
  const room = await query(`SELECT id FROM chat_rooms WHERE id = $1 AND is_active = TRUE`, [roomId]);
  if (!room.rows[0]) {
    res.status(404).json({ error: 'Chatroom not found.' });
    return;
  }
  const existing = await query(
    `SELECT is_banned, banned_until FROM chat_room_members WHERE room_id = $1 AND user_id = $2`,
    [roomId, req.user!.id]
  );
  if (
    existing.rows[0]?.is_banned &&
    (!existing.rows[0].banned_until || new Date(existing.rows[0].banned_until) > new Date())
  ) {
    res.status(403).json({ error: 'You are currently banned from this chatroom.' });
    return;
  }
  await query(
    `INSERT INTO chat_room_members (room_id, user_id, role)
     VALUES ($1, $2, 'MEMBER')
     ON CONFLICT (room_id, user_id) DO UPDATE SET is_banned = FALSE, banned_until = NULL`,
    [roomId, req.user!.id]
  );
  res.json({ ok: true });
});

router.post('/chatrooms/:id/leave', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = req.params.id;
  if (!isValidUuid(roomId)) {
    res.status(400).json({ error: 'Invalid room ID.' });
    return;
  }
  await query(`DELETE FROM chat_room_members WHERE room_id = $1 AND user_id = $2 AND is_banned = FALSE`, [
    roomId,
    req.user!.id,
  ]);
  res.json({ ok: true });
});

router.get('/chatrooms/:id/messages', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = req.params.id;
  if (!isValidUuid(roomId)) {
    res.status(400).json({ error: 'Invalid room ID.' });
    return;
  }
  try {
    const uid = req.user!.id;
    const after = typeof req.query.after === 'string' && req.query.after ? req.query.after : null;

    const memberRes = await query(
      `SELECT role, is_muted, muted_until, is_banned FROM chat_room_members WHERE room_id = $1 AND user_id = $2`,
      [roomId, uid]
    );
    const msgsQuery = after
      ? query(
          `SELECT m.id, m.room_id, m.sender_id, m.content, m.is_removed, m.created_at,
                  COALESCE(p.display_name, 'Member') AS sender_name,
                  rm.role AS sender_role
           FROM chat_room_messages m
           LEFT JOIN user_profiles p ON p.user_id = m.sender_id
           LEFT JOIN chat_room_members rm ON rm.room_id = m.room_id AND rm.user_id = m.sender_id
           WHERE m.room_id = $1 AND m.created_at > $2::timestamptz
             AND NOT EXISTS (
               SELECT 1 FROM user_blocks b
               WHERE (b.blocker_id = $3 AND b.blocked_id = m.sender_id)
                  OR (b.blocker_id = m.sender_id AND b.blocked_id = $3)
             )
           ORDER BY m.created_at ASC, m.id ASC
           LIMIT 80`,
          [roomId, after, uid]
        )
      : query(
          `SELECT * FROM (
             SELECT m.id, m.room_id, m.sender_id, m.content, m.is_removed, m.created_at,
                    COALESCE(p.display_name, 'Member') AS sender_name,
                    rm.role AS sender_role
             FROM chat_room_messages m
             LEFT JOIN user_profiles p ON p.user_id = m.sender_id
             LEFT JOIN chat_room_members rm ON rm.room_id = m.room_id AND rm.user_id = m.sender_id
             WHERE m.room_id = $1
               AND NOT EXISTS (
                 SELECT 1 FROM user_blocks b
                 WHERE (b.blocker_id = $2 AND b.blocked_id = m.sender_id)
                    OR (b.blocker_id = m.sender_id AND b.blocked_id = $2)
               )
             ORDER BY m.created_at DESC, m.id DESC
             LIMIT 60
           ) sub ORDER BY created_at ASC, id ASC`,
          [roomId, uid]
        );

    const membersQuery = query(
      `SELECT rm.user_id, rm.role, rm.is_muted, COALESCE(p.display_name, 'Member') AS display_name,
              (up.last_heartbeat_at > NOW() - INTERVAL '3 minutes' AND COALESCE(p.show_online_status, TRUE)) AS is_online
       FROM chat_room_members rm
       LEFT JOIN user_profiles p ON p.user_id = rm.user_id
       LEFT JOIN user_presence up ON up.user_id = rm.user_id
       WHERE rm.room_id = $1 AND rm.is_banned = FALSE
       ORDER BY is_online DESC, rm.joined_at DESC
       LIMIT 50`,
      [roomId]
    );

    const [msgsRes, membersRes] = await Promise.all([msgsQuery, membersQuery]);

    res.json({
      messages: msgsRes.rows.map((m) => ({
        ...m,
        content: m.is_removed ? '' : m.content,
      })),
      members: membersRes.rows,
      myMembership: memberRes.rows[0] || null,
    });
  } catch (err) {
    console.error('[chatrooms/messages] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load chatroom messages.' });
  }
});

router.post('/chatrooms/:id/messages', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = req.params.id;
  if (!isValidUuid(roomId)) {
    res.status(400).json({ error: 'Invalid room ID.' });
    return;
  }
  const parsed = messageCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Message cannot be empty.' });
    return;
  }
  try {
    const uid = req.user!.id;
    const [roomRes, memberRes] = await Promise.all([
      query(`SELECT slow_mode_seconds, is_active FROM chat_rooms WHERE id = $1`, [roomId]),
      query(
        `SELECT role, is_muted, muted_until, is_banned, last_message_at
         FROM chat_room_members WHERE room_id = $1 AND user_id = $2`,
        [roomId, uid]
      ),
    ]);

    const room = roomRes.rows[0];
    if (!room || !room.is_active) {
      res.status(404).json({ error: 'Chatroom not found.' });
      return;
    }

    const member = memberRes.rows[0];
    if (!member) {
      res.status(403).json({ error: 'Join this chatroom before sending messages.' });
      return;
    }
    if (member.is_banned) {
      res.status(403).json({ error: 'You are banned from this chatroom.' });
      return;
    }
    if (member.is_muted && (!member.muted_until || new Date(member.muted_until) > new Date())) {
      res.status(403).json({ error: 'You are currently muted in this room.' });
      return;
    }

    // Enforce room slow mode
    if (member.last_message_at && room.slow_mode_seconds > 0 && !isStaffRole(req.user!.role)) {
      const elapsedSec = (Date.now() - new Date(member.last_message_at).getTime()) / 1000;
      if (elapsedSec < room.slow_mode_seconds) {
        res.status(429).json({
          error: `Slow mode active. Please wait ${Math.ceil(room.slow_mode_seconds - elapsedSec)}s.`,
        });
        return;
      }
    }

    const inserted = await query(
      `INSERT INTO chat_room_messages (room_id, sender_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, room_id, sender_id, content, is_removed, created_at`,
      [roomId, uid, parsed.data.content]
    );
    await query(
      `UPDATE chat_room_members SET last_message_at = NOW() WHERE room_id = $1 AND user_id = $2`,
      [roomId, uid]
    );

    res.status(201).json({
      message: {
        ...inserted.rows[0],
        sender_name: req.user!.display_name || 'Member',
        sender_role: member.role,
      },
    });
  } catch (err) {
    console.error('[chatrooms/send] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to send message.' });
  }
});

router.post('/chatrooms/:id/messages/:msgId/remove', requireAuth, async (req: AuthedRequest, res) => {
  const { id, msgId } = req.params;
  if (!isValidUuid(id) || !isValidUuid(msgId)) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  const uid = req.user!.id;
  const modCheck = await query(
    `SELECT role FROM chat_room_members WHERE room_id = $1 AND user_id = $2`,
    [id, uid]
  );
  const msgOwner = await query(
    `SELECT sender_id FROM chat_room_messages WHERE id = $1 AND room_id = $2`,
    [msgId, id]
  );
  const canModerate =
    isStaffRole(req.user!.role) ||
    modCheck.rows[0]?.role === 'MODERATOR' ||
    modCheck.rows[0]?.role === 'ADMIN' ||
    msgOwner.rows[0]?.sender_id === uid;

  if (!canModerate) {
    res.status(403).json({ error: 'Not authorized to remove this message.' });
    return;
  }
  await query(
    `UPDATE chat_room_messages SET is_removed = TRUE, removed_by = $3, removed_at = NOW(), content = ''
     WHERE id = $1 AND room_id = $2`,
    [msgId, id, uid]
  );
  res.json({ ok: true });
});

router.post('/chatrooms/:id/members/:userId/moderate', requireAuth, async (req: AuthedRequest, res) => {
  const { id, userId } = req.params;
  const action = req.body?.action;
  if (!isValidUuid(id) || !isValidUuid(userId)) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  const actorMod = await query(
    `SELECT role FROM chat_room_members WHERE room_id = $1 AND user_id = $2`,
    [id, req.user!.id]
  );
  const allowed =
    isStaffRole(req.user!.role) ||
    actorMod.rows[0]?.role === 'ADMIN' ||
    actorMod.rows[0]?.role === 'MODERATOR';
  if (!allowed) {
    res.status(403).json({ error: 'Moderator permissions required.' });
    return;
  }
  if (action === 'MUTE') {
    await query(
      `UPDATE chat_room_members SET is_muted = TRUE, muted_until = NOW() + INTERVAL '1 hour' WHERE room_id = $1 AND user_id = $2`,
      [id, userId]
    );
  } else if (action === 'UNMUTE') {
    await query(
      `UPDATE chat_room_members SET is_muted = FALSE, muted_until = NULL WHERE room_id = $1 AND user_id = $2`,
      [id, userId]
    );
  } else if (action === 'BAN') {
    await query(
      `UPDATE chat_room_members SET is_banned = TRUE, banned_until = NOW() + INTERVAL '24 hours' WHERE room_id = $1 AND user_id = $2`,
      [id, userId]
    );
  } else if (action === 'PROMOTE' && isStaffRole(req.user!.role)) {
    await query(
      `UPDATE chat_room_members SET role = 'MODERATOR' WHERE room_id = $1 AND user_id = $2`,
      [id, userId]
    );
  } else {
    res.status(400).json({ error: 'Invalid moderation action.' });
    return;
  }
  res.json({ ok: true });
});

// --- INTEREST-BASED GROUPS / COMMUNITIES ---

router.get('/groups', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const result = await query(
      `SELECT g.*,
              COALESCE(p.display_name, 'Member') AS owner_name,
              (SELECT COUNT(*)::int FROM group_members gm WHERE gm.group_id = g.id AND gm.status = 'ACTIVE') AS member_count,
              (SELECT COUNT(*)::int FROM group_posts gp WHERE gp.group_id = g.id AND gp.is_removed = FALSE) AS post_count,
              (SELECT gm.status FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id = $1) AS my_status,
              (SELECT gm.role FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id = $1) AS my_role
       FROM groups g
       LEFT JOIN user_profiles p ON p.user_id = g.owner_id
       WHERE g.status = 'ACTIVE'
       ORDER BY g.created_at DESC`,
      [uid]
    );
    res.json({ groups: result.rows });
  } catch (err) {
    console.error('[groups/list] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load groups.' });
  }
});

router.post('/groups', requireAuth, async (req: AuthedRequest, res) => {
  if (!checkRateLimit(`group:create:${req.user!.id}`, 5, 60 * 60_000)) {
    res.status(429).json({ error: 'Group creation limit reached. Please try later.' });
    return;
  }
  const parsed = groupCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid group details.' });
    return;
  }
  try {
    const { name, description, category, privacy } = parsed.data;
    const slug = `${slugify(name) || 'group'}-${Math.random().toString(36).slice(2, 7)}`;
    const group = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO groups (slug, name, description, category, privacy, owner_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [slug, name, description, category, privacy, req.user!.id]
      );
      await client.query(
        `INSERT INTO group_members (group_id, user_id, role, status)
         VALUES ($1, $2, 'OWNER', 'ACTIVE')`,
        [ins.rows[0].id, req.user!.id]
      );
      return ins.rows[0];
    });
    res.status(201).json({ group });
  } catch (err) {
    console.error('[groups/create] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to create group.' });
  }
});

router.get('/groups/:id', requireAuth, async (req: AuthedRequest, res) => {
  const groupId = req.params.id;
  if (!isValidUuid(groupId)) {
    res.status(400).json({ error: 'Invalid group ID.' });
    return;
  }
  try {
    const uid = req.user!.id;
    const groupRes = await query(
      `SELECT g.*, COALESCE(p.display_name, 'Member') AS owner_name
       FROM groups g
       LEFT JOIN user_profiles p ON p.user_id = g.owner_id
       WHERE g.id = $1`,
      [groupId]
    );
    const group = groupRes.rows[0];
    if (!group || (group.status === 'SUSPENDED' && !isStaffRole(req.user!.role))) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }

    const myMember = await query(
      `SELECT role, status FROM group_members WHERE group_id = $1 AND user_id = $2`,
      [groupId, uid]
    );
    const isActiveMember = myMember.rows[0]?.status === 'ACTIVE';
    const isOwnerOrMod =
      isStaffRole(req.user!.role) ||
      myMember.rows[0]?.role === 'OWNER' ||
      myMember.rows[0]?.role === 'MODERATOR';

    const canViewContent = group.privacy === 'PUBLIC' || isActiveMember || isStaffRole(req.user!.role);

    let posts: unknown[] = [];
    let members: unknown[] = [];
    let pending: unknown[] = [];

    if (canViewContent) {
      const [postsRes, membersRes] = await Promise.all([
        query(
          `SELECT gp.*, COALESCE(p.display_name, 'Member') AS author_name
           FROM group_posts gp
           LEFT JOIN user_profiles p ON p.user_id = gp.author_id
           WHERE gp.group_id = $1 AND gp.is_removed = FALSE
           ORDER BY gp.is_announcement DESC, gp.created_at DESC
           LIMIT 50`,
          [groupId]
        ),
        query(
          `SELECT gm.user_id, gm.role, gm.status, gm.joined_at, COALESCE(p.display_name, 'Member') AS display_name
           FROM group_members gm
           LEFT JOIN user_profiles p ON p.user_id = gm.user_id
           WHERE gm.group_id = $1 AND gm.status = 'ACTIVE'
           ORDER BY gm.joined_at ASC`,
          [groupId]
        ),
      ]);
      posts = postsRes.rows;
      members = membersRes.rows;
    }

    if (isOwnerOrMod) {
      const pendRes = await query(
        `SELECT gm.user_id, gm.joined_at, COALESCE(p.display_name, 'Member') AS display_name
         FROM group_members gm
         LEFT JOIN user_profiles p ON p.user_id = gm.user_id
         WHERE gm.group_id = $1 AND gm.status = 'PENDING'`,
        [groupId]
      );
      pending = pendRes.rows;
    }

    res.json({
      group,
      myMembership: myMember.rows[0] || null,
      canViewContent,
      posts,
      members,
      pendingRequests: pending,
    });
  } catch (err) {
    console.error('[groups/detail] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load group details.' });
  }
});

router.post('/groups/:id/join', requireAuth, async (req: AuthedRequest, res) => {
  const groupId = req.params.id;
  if (!isValidUuid(groupId)) {
    res.status(400).json({ error: 'Invalid group ID.' });
    return;
  }
  const gRes = await query(`SELECT privacy, owner_id, name, status FROM groups WHERE id = $1`, [groupId]);
  const group = gRes.rows[0];
  if (!group || group.status !== 'ACTIVE') {
    res.status(404).json({ error: 'Group not found.' });
    return;
  }
  const status = group.privacy === 'PRIVATE' ? 'PENDING' : 'ACTIVE';
  await query(
    `INSERT INTO group_members (group_id, user_id, role, status)
     VALUES ($1, $2, 'MEMBER', $3)
     ON CONFLICT (group_id, user_id) DO UPDATE SET status = CASE WHEN group_members.status = 'ACTIVE' THEN 'ACTIVE' ELSE $3 END`,
    [groupId, req.user!.id, status]
  );
  if (status === 'PENDING') {
    await query(
      `INSERT INTO notifications (user_id, type, title, body, metadata)
       VALUES ($1, 'GROUP_REQUEST', 'New group join request', $2, $3::jsonb)`,
      [
        group.owner_id,
        `${req.user!.display_name || 'A member'} requested to join ${group.name}.`,
        JSON.stringify({ groupId }),
      ]
    );
  }
  res.json({ ok: true, status });
});

router.post('/groups/:id/leave', requireAuth, async (req: AuthedRequest, res) => {
  const groupId = req.params.id;
  if (!isValidUuid(groupId)) {
    res.status(400).json({ error: 'Invalid group ID.' });
    return;
  }
  const ownerCheck = await query(`SELECT owner_id FROM groups WHERE id = $1`, [groupId]);
  if (ownerCheck.rows[0]?.owner_id === req.user!.id) {
    res.status(400).json({ error: 'Group owners cannot leave their own group; delete it instead.' });
    return;
  }
  await query(`DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`, [groupId, req.user!.id]);
  res.json({ ok: true });
});

router.post('/groups/:id/members/:userId/decide', requireAuth, async (req: AuthedRequest, res) => {
  const { id, userId } = req.params;
  const decision = req.body?.decision;
  if (!isValidUuid(id) || !isValidUuid(userId)) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  const actor = await query(`SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2`, [
    id,
    req.user!.id,
  ]);
  if (!isStaffRole(req.user!.role) && !['OWNER', 'MODERATOR'].includes(actor.rows[0]?.role)) {
    res.status(403).json({ error: 'Only owners or moderators can manage join requests.' });
    return;
  }
  if (decision === 'APPROVE') {
    await query(
      `UPDATE group_members SET status = 'ACTIVE' WHERE group_id = $1 AND user_id = $2`,
      [id, userId]
    );
    await query(
      `INSERT INTO notifications (user_id, type, title, body, metadata)
       VALUES ($1, 'GROUP_ACTIVITY', 'Join request approved', 'You can now participate in the group.', $2::jsonb)`,
      [userId, JSON.stringify({ groupId: id })]
    );
  } else {
    await query(`DELETE FROM group_members WHERE group_id = $1 AND user_id = $2 AND role = 'MEMBER'`, [
      id,
      userId,
    ]);
  }
  res.json({ ok: true });
});

router.post('/groups/:id/posts', requireAuth, async (req: AuthedRequest, res) => {
  const groupId = req.params.id;
  if (!isValidUuid(groupId)) {
    res.status(400).json({ error: 'Invalid group ID.' });
    return;
  }
  const parsed = groupPostSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Post cannot be empty.' });
    return;
  }
  const member = await query(
    `SELECT role, status FROM group_members WHERE group_id = $1 AND user_id = $2`,
    [groupId, req.user!.id]
  );
  if (!member.rows[0] || member.rows[0].status !== 'ACTIVE') {
    res.status(403).json({ error: 'Join this group before posting.' });
    return;
  }
  const isAnnouncement =
    parsed.data.is_announcement &&
    (member.rows[0].role === 'OWNER' || member.rows[0].role === 'MODERATOR');

  const ins = await query(
    `INSERT INTO group_posts (group_id, author_id, title, content, is_announcement)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [groupId, req.user!.id, parsed.data.title, parsed.data.content, isAnnouncement]
  );
  res.status(201).json({
    post: { ...ins.rows[0], author_name: req.user!.display_name || 'Member' },
  });
});

router.delete('/groups/:id', requireAuth, async (req: AuthedRequest, res) => {
  const groupId = req.params.id;
  if (!isValidUuid(groupId)) {
    res.status(400).json({ error: 'Invalid group ID.' });
    return;
  }
  const gRes = await query(`SELECT owner_id FROM groups WHERE id = $1`, [groupId]);
  if (!gRes.rows[0]) {
    res.status(404).json({ error: 'Group not found.' });
    return;
  }
  if (gRes.rows[0].owner_id !== req.user!.id && !isStaffRole(req.user!.role)) {
    res.status(403).json({ error: 'Only the group owner can delete this group.' });
    return;
  }
  await query(`DELETE FROM groups WHERE id = $1`, [groupId]);
  res.json({ ok: true });
});

export default router;
