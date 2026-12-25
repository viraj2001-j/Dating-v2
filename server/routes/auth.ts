import { Router } from 'express';
import { query, withTransaction } from '../db/pool.ts';
import { requireAuth, type AuthedRequest } from '../lib/auth.ts';
import {
  calculateAge,
  checkRateLimit,
  createSessionToken,
  hashPassword,
  isAdult,
  verifyPassword,
} from '../lib/security.ts';
import {
  changePasswordSchema,
  localeEnum,
  loginSchema,
  registerSchema,
} from '../lib/validation.ts';

const router = Router();

// Public geography & platform settings (zero personal info, zero fake counts)
router.get('/meta/geography', async (_req, res) => {
  try {
    const [provinces, districts, settings, memberCount] = await Promise.all([
      query(`SELECT id, code, name_en, name_si, name_ta FROM provinces ORDER BY id ASC`),
      query(`SELECT id, province_id, code, name_en, name_si, name_ta FROM districts ORDER BY name_en ASC`),
      query(`SELECT key, value FROM platform_settings WHERE key IN ('registration_enabled','discovery_enabled','random_chat_enabled','chatrooms_enabled','maintenance_mode','community_guidelines')`),
      query(`SELECT COUNT(*)::int AS total FROM users WHERE status = 'ACTIVE' AND role = 'USER'`),
    ]);

    const settingsMap: Record<string, unknown> = {};
    for (const row of settings.rows) {
      settingsMap[row.key] = row.value;
    }

    res.json({
      provinces: provinces.rows,
      districts: districts.rows,
      settings: settingsMap,
      activeMemberCount: memberCount.rows[0]?.total ?? 0,
    });
  } catch (err) {
    console.error('[meta] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load reference data.' });
  }
});

router.post('/auth/register', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`register:${clientIp}`, 12, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
    return;
  }

  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid registration details.',
      issues: parsed.error.issues,
    });
    return;
  }

  try {
    const regSetting = await query(`SELECT value FROM platform_settings WHERE key = 'registration_enabled'`);
    if (regSetting.rows[0] && regSetting.rows[0].value === false) {
      res.status(403).json({ error: 'New registrations are currently paused.' });
      return;
    }

    const { displayName, email, password, dateOfBirth, preferredLocale } = parsed.data;
    if (!isAdult(dateOfBirth)) {
      res.status(400).json({ error: 'You must be at least 18 years old to register.' });
      return;
    }

    const existing = await query(`SELECT id FROM users WHERE email = $1`, [email]);
    if (existing.rowCount && existing.rowCount > 0) {
      res.status(409).json({ error: 'An account could not be created with this email address.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const { rawToken, tokenHash } = createSessionToken();
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const createdUser = await withTransaction(async (client) => {
      const userRes = await client.query<{ id: string; email: string; role: string; preferred_locale: string }>(
        `INSERT INTO users
          (email, password_hash, role, status, date_of_birth, preferred_locale, terms_accepted_at, privacy_accepted_at, last_login_at)
         VALUES ($1, $2, 'USER', 'ACTIVE', $3, $4, NOW(), NOW(), NOW())
         RETURNING id, email, role, preferred_locale`,
        [email, passwordHash, dateOfBirth, preferredLocale]
      );
      const user = userRes.rows[0];

      await client.query(
        `INSERT INTO user_profiles (user_id, display_name, languages, profile_completion_score)
         VALUES ($1, $2, ARRAY[$3]::TEXT[], 15)`,
        [user.id, displayName, preferredLocale]
      );

      await client.query(
        `INSERT INTO user_preferences (user_id) VALUES ($1)`,
        [user.id]
      );

      await client.query(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
        [user.id, tokenHash, expiresAt.toISOString()]
      );

      await client.query(
        `INSERT INTO notifications (user_id, type, title, body)
         VALUES ($1, 'WELCOME', 'Welcome to Serendib Connect', 'Complete your profile so genuine members can discover you.')`,
        [user.id]
      );

      return user;
    });

    res.status(201).json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      user: {
        id: createdUser.id,
        email: createdUser.email,
        role: createdUser.role,
        preferred_locale: createdUser.preferred_locale,
        display_name: displayName,
      },
    });
  } catch (err) {
    console.error('[auth/register] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to complete registration.' });
  }
});

router.post('/auth/login', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`login:${clientIp}`, 20, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
    return;
  }

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email address and password.' });
    return;
  }

  try {
    const { email, password } = parsed.data;
    const result = await query<{
      id: string;
      email: string;
      password_hash: string;
      role: string;
      status: string;
      preferred_locale: string;
      suspended_until: string | null;
      display_name: string;
    }>(
      `SELECT u.id, u.email, u.password_hash, u.role, u.status, u.preferred_locale,
              u.suspended_until::text, COALESCE(p.display_name, '') AS display_name
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.email = $1
       LIMIT 1`,
      [email]
    );

    const user = result.rows[0];
    // Generic message so we never leak whether an email is registered
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.status === 'BANNED') {
      res.status(403).json({ error: 'This account has been permanently banned.' });
      return;
    }
    if (user.status === 'SUSPENDED') {
      if (user.suspended_until && new Date(user.suspended_until) <= new Date()) {
        await query(`UPDATE users SET status = 'ACTIVE', suspended_until = NULL WHERE id = $1`, [user.id]);
      } else {
        res.status(403).json({ error: 'This account is temporarily suspended.' });
        return;
      }
    }
    if (user.status === 'DELETED') {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    // Reactivate voluntarily deactivated accounts upon login
    if (user.status === 'DEACTIVATED') {
      await query(`UPDATE users SET status = 'ACTIVE', updated_at = NOW() WHERE id = $1`, [user.id]);
    }

    const { rawToken, tokenHash } = createSessionToken();
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    await query(
      `INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [user.id, tokenHash, expiresAt.toISOString()]
    );
    await query(`UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1`, [user.id]);

    res.json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        preferred_locale: user.preferred_locale,
        display_name: user.display_name,
      },
    });
  } catch (err) {
    console.error('[auth/login] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to sign in.' });
  }
});

router.post('/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await query(`DELETE FROM user_sessions WHERE id = $1`, [req.user!.session_id]);
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

router.get('/auth/me', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const [profileRes, prefsRes, photosRes, unreadNotifRes, unreadMsgRes] = await Promise.all([
      query(
        `SELECT p.*, pr.name_en AS province_name, d.name_en AS district_name
         FROM user_profiles p
         LEFT JOIN provinces pr ON pr.id = p.province_id
         LEFT JOIN districts d ON d.id = p.district_id
         WHERE p.user_id = $1`,
        [uid]
      ),
      query(`SELECT * FROM user_preferences WHERE user_id = $1`, [uid]),
      query(
        `SELECT id, mime_type, size_bytes, sort_order, is_primary, created_at
         FROM user_photos WHERE user_id = $1 ORDER BY sort_order ASC, created_at ASC`,
        [uid]
      ),
      query(`SELECT COUNT(*)::int AS c FROM notifications WHERE user_id = $1 AND is_read = FALSE`, [uid]),
      query(
        `SELECT COUNT(*)::int AS c
         FROM messages m
         INNER JOIN conversation_participants cp ON cp.conversation_id = m.conversation_id AND cp.user_id = $1
         INNER JOIN conversations c ON c.id = m.conversation_id
         WHERE m.sender_id <> $1
           AND m.is_deleted = FALSE
           AND c.type = 'MATCH'
           AND (cp.last_read_at IS NULL OR m.created_at > cp.last_read_at)`,
        [uid]
      ),
    ]);

    res.json({
      user: {
        id: req.user!.id,
        email: req.user!.email,
        role: req.user!.role,
        status: req.user!.status,
        preferred_locale: req.user!.preferred_locale,
        age: calculateAge(req.user!.date_of_birth),
      },
      profile: profileRes.rows[0] || null,
      preferences: prefsRes.rows[0] || null,
      photos: photosRes.rows,
      unreadNotifications: unreadNotifRes.rows[0]?.c ?? 0,
      unreadMessages: unreadMsgRes.rows[0]?.c ?? 0,
    });
  } catch (err) {
    console.error('[auth/me] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load account details.' });
  }
});

router.patch('/auth/locale', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = localeEnum.safeParse(req.body?.locale);
  if (!parsed.success) {
    res.status(400).json({ error: 'Unsupported language.' });
    return;
  }
  await query(`UPDATE users SET preferred_locale = $1, updated_at = NOW() WHERE id = $2`, [
    parsed.data,
    req.user!.id,
  ]);
  res.json({ ok: true, locale: parsed.data });
});

router.post('/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
    return;
  }
  try {
    const uRes = await query<{ password_hash: string }>(
      `SELECT password_hash FROM users WHERE id = $1`,
      [req.user!.id]
    );
    if (!uRes.rows[0] || !verifyPassword(parsed.data.currentPassword, uRes.rows[0].password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const newHash = hashPassword(parsed.data.newPassword);
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
        [newHash, req.user!.id]
      );
      // Revoke all other active sessions
      await client.query(
        `DELETE FROM user_sessions WHERE user_id = $1 AND id <> $2`,
        [req.user!.id, req.user!.session_id]
      );
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body)
         VALUES ($1, 'SECURITY', 'Password changed', 'Your password was updated and other active sessions were signed out.')`,
        [req.user!.id]
      );
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('[auth/change-password] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to update password.' });
  }
});

router.post('/auth/deactivate', requireAuth, async (req: AuthedRequest, res) => {
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE users SET status = 'DEACTIVATED', updated_at = NOW() WHERE id = $1`,
      [req.user!.id]
    );
    await client.query(`UPDATE user_profiles SET is_paused = TRUE WHERE user_id = $1`, [req.user!.id]);
    await client.query(`DELETE FROM user_sessions WHERE user_id = $1`, [req.user!.id]);
    await client.query(
      `UPDATE random_chat_queue SET status = 'CANCELLED', updated_at = NOW() WHERE user_id = $1 AND status = 'WAITING'`,
      [req.user!.id]
    );
  });
  res.json({ ok: true });
});

router.delete('/auth/account', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.id;
    const anonymizedEmail = `deleted+${uid}@removed.local`;
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE users
         SET status = 'DELETED', email = $2, password_hash = 'deleted', deleted_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [uid, anonymizedEmail]
      );
      await client.query(
        `UPDATE user_profiles
         SET display_name = 'Deleted Member', bio = '', profession = '', education = '', lifestyle = '',
             city = '', is_paused = TRUE, show_in_discovery = FALSE, show_profile_publicly = FALSE,
             show_location = FALSE, show_online_status = FALSE, interests = ARRAY[]::TEXT[], hobbies = ARRAY[]::TEXT[]
         WHERE user_id = $1`,
        [uid]
      );
      await client.query(`DELETE FROM user_photos WHERE user_id = $1`, [uid]);
      await client.query(`DELETE FROM user_sessions WHERE user_id = $1`, [uid]);
      await client.query(
        `UPDATE random_chat_queue SET status = 'CANCELLED' WHERE user_id = $1 AND status = 'WAITING'`,
        [uid]
      );
      await client.query(
        `INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id, details)
         VALUES ($1, 'USER_SELF_DELETED', 'USER', $1, '{}'::jsonb)`,
        [uid]
      );
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('[auth/delete] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to delete account.' });
  }
});

export default router;
