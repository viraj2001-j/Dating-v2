import { Router } from 'express';
import { query, withTransaction } from '../db/pool.ts';
import { requireAuth, requireRoles, type AuthedRequest } from '../lib/auth.ts';
import { createSessionToken, hashPassword, isValidUuid } from '../lib/security.ts';
import { adminClaimSchema, reportCreateSchema } from '../lib/validation.ts';

const router = Router();

// --- NOTIFICATIONS ---

router.get('/notifications', requireAuth, async (req: AuthedRequest, res) => {
  const result = await query(
    `SELECT id, type, title, body, metadata, is_read, created_at
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [req.user!.id]
  );
  res.json({ notifications: result.rows });
});

router.post('/notifications/:id/read', requireAuth, async (req: AuthedRequest, res) => {
  if (!isValidUuid(req.params.id)) {
    res.status(400).json({ error: 'Invalid notification ID.' });
    return;
  }
  await query(
    `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = $1 AND user_id = $2`,
    [req.params.id, req.user!.id]
  );
  res.json({ ok: true });
});

router.post('/notifications/read-all', requireAuth, async (req: AuthedRequest, res) => {
  await query(
    `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE user_id = $1 AND is_read = FALSE`,
    [req.user!.id]
  );
  res.json({ ok: true });
});

// --- SAFETY REPORTS ---

router.post('/reports', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = reportCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid report.' });
    return;
  }
  const d = parsed.data;
  const ins = await query(
    `INSERT INTO user_reports (reporter_id, reported_user_id, category, description, context_type, context_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, status, created_at`,
    [
      req.user!.id,
      d.reportedUserId ?? null,
      d.category,
      d.description,
      d.contextType,
      d.contextId ?? null,
    ]
  );
  res.status(201).json({ report: ins.rows[0] });
});

// --- ONE-TIME FIRST-RUN ADMIN SETUP ---

router.get('/admin/status', async (_req, res) => {
  const existing = await query(
    `SELECT COUNT(*)::int AS c FROM users WHERE role IN ('SUPER_ADMIN', 'ADMIN') AND status <> 'DELETED'`
  );
  const envConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
  res.json({
    adminExists: (existing.rows[0]?.c ?? 0) > 0,
    envConfigured,
  });
});

router.post('/admin/claim', async (req, res) => {
  const parsed = adminClaimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin setup input.' });
    return;
  }
  try {
    const result = await withTransaction(async (client) => {
      // Lock check inside transaction prevents concurrent claiming
      await client.query(`LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE`);
      const existing = await client.query(
        `SELECT 1 FROM users WHERE role IN ('SUPER_ADMIN', 'ADMIN') AND status <> 'DELETED' LIMIT 1`
      );
      if (existing.rowCount && existing.rowCount > 0) {
        return { locked: true as const };
      }

      const hash = hashPassword(parsed.data.password);
      const { rawToken, tokenHash } = createSessionToken();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const userRes = await client.query<{ id: string; email: string; role: string }>(
        `INSERT INTO users (email, password_hash, role, status, date_of_birth, preferred_locale, terms_accepted_at, privacy_accepted_at, last_login_at)
         VALUES ($1, $2, 'SUPER_ADMIN', 'ACTIVE', '1990-01-01', 'en', NOW(), NOW(), NOW())
         RETURNING id, email, role`,
        [parsed.data.email, hash]
      );
      const admin = userRes.rows[0];
      await client.query(
        `INSERT INTO user_profiles (user_id, display_name, bio, profile_completed, show_in_discovery, show_profile_publicly)
         VALUES ($1, $2, 'Platform Administrator', FALSE, FALSE, FALSE)`,
        [admin.id, parsed.data.displayName]
      );
      await client.query(
        `INSERT INTO user_preferences (user_id) VALUES ($1)`,
        [admin.id]
      );
      await client.query(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
        [admin.id, tokenHash, expiresAt.toISOString()]
      );
      await client.query(
        `INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id, details)
         VALUES ($1, 'ADMIN_FIRST_RUN_CLAIMED', 'USER', $1, $2::jsonb)`,
        [admin.id, JSON.stringify({ email: admin.email })]
      );

      return { locked: false as const, admin, token: rawToken };
    });

    if (result.locked) {
      res.status(409).json({ error: 'An administrator account has already been configured.' });
      return;
    }

    res.status(201).json({
      token: result.token,
      user: result.admin,
    });
  } catch (err) {
    console.error('[admin/claim] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to claim administrator account.' });
  }
});

// --- PROTECTED ADMIN DASHBOARD ---

const staffAuth = requireRoles(['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'SUPPORT']);
const adminOnly = requireRoles(['SUPER_ADMIN', 'ADMIN']);

router.get('/admin/overview', staffAuth, async (_req, res) => {
  try {
    const [members, recent, matches, messages, roomMsgs, groupMembers, pendingReports, resolvedReports] =
      await Promise.all([
        query(`SELECT
                 COUNT(*)::int AS total,
                 COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active,
                 COUNT(*) FILTER (WHERE status = 'SUSPENDED')::int AS suspended,
                 COUNT(*) FILTER (WHERE status = 'BANNED')::int AS banned
               FROM users WHERE role = 'USER' AND status <> 'DELETED'`),
        query(`SELECT COUNT(*)::int AS c FROM users WHERE role = 'USER' AND created_at > NOW() - INTERVAL '7 days'`),
        query(`SELECT COUNT(*)::int AS c FROM matches WHERE status = 'ACTIVE'`),
        query(`SELECT COUNT(*)::int AS c FROM messages WHERE is_deleted = FALSE`),
        query(`SELECT COUNT(*)::int AS c FROM chat_room_messages WHERE is_removed = FALSE`),
        query(`SELECT COUNT(*)::int AS c FROM group_members WHERE status = 'ACTIVE'`),
        query(`SELECT COUNT(*)::int AS c FROM user_reports WHERE status IN ('PENDING', 'IN_REVIEW')`),
        query(`SELECT COUNT(*)::int AS c FROM user_reports WHERE status IN ('RESOLVED', 'DISMISSED')`),
      ]);

    res.json({
      metrics: {
        registeredMembers: members.rows[0]?.total ?? 0,
        activeMembers: members.rows[0]?.active ?? 0,
        suspendedMembers: members.rows[0]?.suspended ?? 0,
        bannedMembers: members.rows[0]?.banned ?? 0,
        newRegistrations7d: recent.rows[0]?.c ?? 0,
        totalMatches: matches.rows[0]?.c ?? 0,
        totalPrivateMessages: messages.rows[0]?.c ?? 0,
        totalRoomMessages: roomMsgs.rows[0]?.c ?? 0,
        communityMemberships: groupMembers.rows[0]?.c ?? 0,
        pendingReports: pendingReports.rows[0]?.c ?? 0,
        resolvedReports: resolvedReports.rows[0]?.c ?? 0,
      },
    });
  } catch (err) {
    console.error('[admin/overview] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load dashboard metrics.' });
  }
});

router.get('/admin/members', staffAuth, async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
  const params: unknown[] = [];
  const where: string[] = [`u.role = 'USER'`];
  if (search) {
    params.push(`%${search}%`);
    where.push(`(LOWER(u.email) LIKE $${params.length} OR LOWER(COALESCE(p.display_name,'')) LIKE $${params.length})`);
  }
  if (status && ['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED', 'DELETED'].includes(status)) {
    params.push(status);
    where.push(`u.status = $${params.length}`);
  }
  const result = await query(
    `SELECT u.id, u.email, u.status, u.role, u.created_at, u.last_login_at, u.suspended_until,
            COALESCE(p.display_name, '') AS display_name,
            COALESCE(p.profile_completion_score, 0) AS completion_score,
            d.name_en AS district_name,
            (SELECT COUNT(*)::int FROM user_reports r WHERE r.reported_user_id = u.id) AS report_count
     FROM users u
     LEFT JOIN user_profiles p ON p.user_id = u.id
     LEFT JOIN districts d ON d.id = p.district_id
     WHERE ${where.join(' AND ')}
     ORDER BY u.created_at DESC
     LIMIT 100`,
    params
  );
  res.json({ members: result.rows });
});

router.post('/admin/members/:id/action', staffAuth, async (req: AuthedRequest, res) => {
  const targetId = req.params.id;
  if (!isValidUuid(targetId)) {
    res.status(400).json({ error: 'Invalid member ID.' });
    return;
  }
  const action = String(req.body?.action || '').toUpperCase();
  const reason = String(req.body?.reason || '').trim().slice(0, 500);
  const days = Math.min(365, Math.max(1, Number(req.body?.days) || 7));

  if (!['WARNING', 'SUSPEND', 'BAN', 'UNBAN', 'REINSTATE'].includes(action)) {
    res.status(400).json({ error: 'Unsupported moderation action.' });
    return;
  }

  await withTransaction(async (client) => {
    if (action === 'SUSPEND') {
      await client.query(
        `UPDATE users SET status = 'SUSPENDED', suspended_until = NOW() + ($2 || ' days')::interval, updated_at = NOW()
         WHERE id = $1 AND role = 'USER'`,
        [targetId, String(days)]
      );
      await client.query(`DELETE FROM user_sessions WHERE user_id = $1`, [targetId]);
    } else if (action === 'BAN') {
      await client.query(
        `UPDATE users SET status = 'BANNED', suspended_until = NULL, updated_at = NOW()
         WHERE id = $1 AND role = 'USER'`,
        [targetId]
      );
      await client.query(`DELETE FROM user_sessions WHERE user_id = $1`, [targetId]);
    } else if (action === 'UNBAN' || action === 'REINSTATE') {
      await client.query(
        `UPDATE users SET status = 'ACTIVE', suspended_until = NULL, updated_at = NOW()
         WHERE id = $1 AND role = 'USER'`,
        [targetId]
      );
    }

    await client.query(
      `INSERT INTO moderation_actions (target_user_id, moderator_id, action_type, reason)
       VALUES ($1, $2, $3, $4)`,
      [targetId, req.user!.id, action, reason]
    );

    await client.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES ($1, 'MODERATION', $2, $3)`,
      [
        targetId,
        action === 'WARNING' ? 'Community guideline warning' : `Account update: ${action}`,
        reason || 'Your account status was reviewed by the moderation team.',
      ]
    );

    await client.query(
      `INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, 'USER', $3, $4::jsonb)`,
      [req.user!.id, `MEMBER_${action}`, targetId, JSON.stringify({ reason, days })]
    );
  });

  res.json({ ok: true });
});

router.get('/admin/reports', staffAuth, async (_req, res) => {
  const result = await query(
    `SELECT r.*,
            COALESCE(rep.display_name, 'Member') AS reporter_name,
            COALESCE(tgt.display_name, 'Member') AS reported_name
     FROM user_reports r
     LEFT JOIN user_profiles rep ON rep.user_id = r.reporter_id
     LEFT JOIN user_profiles tgt ON tgt.user_id = r.reported_user_id
     ORDER BY CASE r.status WHEN 'PENDING' THEN 1 WHEN 'IN_REVIEW' THEN 2 ELSE 3 END, r.created_at DESC
     LIMIT 100`
  );
  res.json({ reports: result.rows });
});

router.patch('/admin/reports/:id', staffAuth, async (req: AuthedRequest, res) => {
  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid report ID.' });
    return;
  }
  const status = String(req.body?.status || '').toUpperCase();
  const resolution = String(req.body?.resolution || '').trim().slice(0, 500);
  const internalNotes = String(req.body?.internalNotes || '').trim().slice(0, 1000);
  if (!['PENDING', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE user_reports
       SET status = $2, resolution = $3, internal_notes = $4, assigned_to = COALESCE(assigned_to, $5), updated_at = NOW()
       WHERE id = $1`,
      [id, status, resolution, internalNotes, req.user!.id]
    );
    await client.query(
      `INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'REPORT_UPDATED', 'REPORT', $2, $3::jsonb)`,
      [req.user!.id, id, JSON.stringify({ status })]
    );
  });
  res.json({ ok: true });
});

router.get('/admin/audit-logs', adminOnly, async (_req, res) => {
  const result = await query(
    `SELECT l.*, COALESCE(p.display_name, u.email, 'System') AS actor_name
     FROM admin_audit_logs l
     LEFT JOIN users u ON u.id = l.actor_id
     LEFT JOIN user_profiles p ON p.user_id = l.actor_id
     ORDER BY l.created_at DESC
     LIMIT 100`
  );
  res.json({ logs: result.rows });
});

router.get('/admin/settings', adminOnly, async (_req, res) => {
  const result = await query(`SELECT key, value, updated_at FROM platform_settings ORDER BY key ASC`);
  const map: Record<string, unknown> = {};
  for (const r of result.rows) map[r.key] = r.value;
  res.json({ settings: map });
});

router.put('/admin/settings', adminOnly, async (req: AuthedRequest, res) => {
  const allowedKeys = [
    'registration_enabled',
    'discovery_enabled',
    'random_chat_enabled',
    'chatrooms_enabled',
    'maintenance_mode',
    'community_guidelines',
  ];
  await withTransaction(async (client) => {
    for (const key of allowedKeys) {
      if (key in (req.body || {})) {
        await client.query(
          `INSERT INTO platform_settings (key, value, updated_by, updated_at)
           VALUES ($1, $2::jsonb, $3, NOW())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = $3, updated_at = NOW()`,
          [key, JSON.stringify(req.body[key]), req.user!.id]
        );
      }
    }
    await client.query(
      `INSERT INTO admin_audit_logs (actor_id, action, entity_type, details)
       VALUES ($1, 'SETTINGS_UPDATED', 'PLATFORM', $2::jsonb)`,
      [req.user!.id, JSON.stringify(Object.keys(req.body || {}).filter((k) => allowedKeys.includes(k)))]
    );
  });
  res.json({ ok: true });
});

export default router;
