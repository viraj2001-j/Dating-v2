import crypto from 'crypto';
import fs from 'fs';
import { Router } from 'express';
import multer from 'multer';
import { query, withTransaction } from '../db/pool.ts';
import { requireAuth, isStaffRole, resolveSessionUser, type AuthedRequest } from '../lib/auth.ts';
import {
  buildSharedSignals,
  calculateAge,
  computeProfileCompletion,
  detectImageType,
  ensureUploadsDir,
  isValidUuid,
  resolveSafeUploadPath,
  stripJpegMetadata,
} from '../lib/security.ts';
import { preferencesUpdateSchema, profileUpdateSchema } from '../lib/validation.ts';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB limit
});

router.put('/profile', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid profile data.',
      issues: parsed.error.issues,
    });
    return;
  }

  try {
    const uid = req.user!.id;
    const p = parsed.data;
    const photoRes = await query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM user_photos WHERE user_id = $1`,
      [uid]
    );
    const { score, completed } = computeProfileCompletion({
      ...p,
      photo_count: photoRes.rows[0]?.c ?? 0,
    });

    const updated = await query(
      `UPDATE user_profiles SET
         display_name = $2,
         gender = $3,
         bio = $4,
         profession = $5,
         education = $6,
         lifestyle = $7,
         relationship_intention = $8,
         preferred_connections = $9,
         languages = $10,
         interests = $11,
         hobbies = $12,
         country_code = $13,
         country_name = $14,
         province_id = $15,
         district_id = $16,
         city = $17,
         is_paused = COALESCE($18, is_paused),
         show_in_discovery = COALESCE($19, show_in_discovery),
         show_location = COALESCE($20, show_location),
         show_online_status = COALESCE($21, show_online_status),
         show_read_receipts = COALESCE($22, show_read_receipts),
         show_profile_publicly = COALESCE($23, show_profile_publicly),
         profile_completed = $24,
         profile_completion_score = $25,
         updated_at = NOW()
       WHERE user_id = $1
       RETURNING *`,
      [
        uid,
        p.display_name,
        p.gender,
        p.bio,
        p.profession,
        p.education,
        p.lifestyle,
        p.relationship_intention,
        p.preferred_connections,
        p.languages,
        p.interests,
        p.hobbies,
        p.country_code,
        p.country_name,
        p.country_code === 'LK' ? (p.province_id ?? null) : null,
        p.country_code === 'LK' ? (p.district_id ?? null) : null,
        p.city,
        p.is_paused ?? null,
        p.show_in_discovery ?? null,
        p.show_location ?? null,
        p.show_online_status ?? null,
        p.show_read_receipts ?? null,
        p.show_profile_publicly ?? null,
        completed,
        score,
      ]
    );

    res.json({ profile: updated.rows[0] });
  } catch (err) {
    console.error('[profile/update] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to save profile.' });
  }
});

router.put('/preferences', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = preferencesUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid preferences.' });
    return;
  }
  const d = parsed.data;
  if (d.min_age > d.max_age) {
    res.status(400).json({ error: 'Minimum age cannot exceed maximum age.' });
    return;
  }
  try {
    const updated = await query(
      `UPDATE user_preferences SET
         min_age = $2,
         max_age = $3,
         preferred_genders = $4,
         preferred_intentions = $5,
         preferred_languages = $6,
         preferred_country = $7,
         preferred_province_id = $8,
         preferred_district_id = $9,
         notify_matches = COALESCE($10, notify_matches),
         notify_messages = COALESCE($11, notify_messages),
         notify_groups = COALESCE($12, notify_groups),
         notify_announcements = COALESCE($13, notify_announcements),
         updated_at = NOW()
       WHERE user_id = $1
       RETURNING *`,
      [
        req.user!.id,
        d.min_age,
        d.max_age,
        d.preferred_genders,
        d.preferred_intentions,
        d.preferred_languages,
        d.preferred_country,
        d.preferred_province_id ?? null,
        d.preferred_district_id ?? null,
        d.notify_matches ?? null,
        d.notify_messages ?? null,
        d.notify_groups ?? null,
        d.notify_announcements ?? null,
      ]
    );
    res.json({ preferences: updated.rows[0] });
  } catch (err) {
    console.error('[preferences] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to save preferences.' });
  }
});

// Upload profile photo with magic-byte verification, JPEG EXIF stripping & local path confinement
router.post('/profile/photos', requireAuth, upload.single('photo'), async (req: AuthedRequest, res) => {
  const file = req.file;
  if (!file || !file.buffer) {
    res.status(400).json({ error: 'Please select an image file (JPEG, PNG, or WebP).' });
    return;
  }

  const detected = detectImageType(file.buffer);
  if (!detected) {
    res.status(400).json({ error: 'Unsupported or invalid image format. Only JPEG, PNG, and WebP are accepted.' });
    return;
  }

  try {
    const uid = req.user!.id;
    const countRes = await query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM user_photos WHERE user_id = $1`,
      [uid]
    );
    if ((countRes.rows[0]?.c ?? 0) >= 6) {
      res.status(400).json({ error: 'Maximum of 6 profile photos allowed.' });
      return;
    }

    const sanitizedBuffer =
      detected.mime === 'image/jpeg' ? stripJpegMetadata(file.buffer) : file.buffer;

    const storageKey = `${crypto.randomUUID()}.${detected.ext}`;
    const safePath = resolveSafeUploadPath(storageKey);
    if (!safePath) {
      res.status(500).json({ error: 'Unable to store image.' });
      return;
    }

    ensureUploadsDir();
    fs.writeFileSync(safePath, sanitizedBuffer);

    const isPrimary = (countRes.rows[0]?.c ?? 0) === 0;
    const sortOrder = countRes.rows[0]?.c ?? 0;

    const inserted = await query(
      `INSERT INTO user_photos (user_id, storage_key, mime_type, size_bytes, sort_order, is_primary)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, mime_type, size_bytes, sort_order, is_primary, created_at`,
      [uid, storageKey, detected.mime, sanitizedBuffer.length, sortOrder, isPrimary]
    );

    // Refresh completion score
    const profRes = await query(`SELECT * FROM user_profiles WHERE user_id = $1`, [uid]);
    if (profRes.rows[0]) {
      const { score, completed } = computeProfileCompletion({
        ...profRes.rows[0],
        photo_count: sortOrder + 1,
      });
      await query(
        `UPDATE user_profiles SET profile_completion_score = $2, profile_completed = $3, updated_at = NOW() WHERE user_id = $1`,
        [uid, score, completed]
      );
    }

    res.status(201).json({ photo: inserted.rows[0] });
  } catch (err) {
    console.error('[profile/photos] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to upload photo.' });
  }
});

// Controlled image serving route (checks auth, privacy & blocklist)
router.get('/photos/:id', async (req, res) => {
  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(404).end();
    return;
  }
  try {
    const viewer = await resolveSessionUser(req);
    const photoRes = await query<{
      user_id: string;
      storage_key: string;
      mime_type: string;
      show_profile_publicly: boolean;
      status: string;
    }>(
      `SELECT ph.user_id, ph.storage_key, ph.mime_type, p.show_profile_publicly, u.status
       FROM user_photos ph
       INNER JOIN users u ON u.id = ph.user_id
       INNER JOIN user_profiles p ON p.user_id = ph.user_id
       WHERE ph.id = $1
       LIMIT 1`,
      [id]
    );
    const photo = photoRes.rows[0];
    if (!photo || photo.status === 'DELETED' || photo.status === 'BANNED') {
      res.status(404).end();
      return;
    }

    const isOwner = viewer?.id === photo.user_id;
    const isStaff = viewer && isStaffRole(viewer.role);

    if (!isOwner && !isStaff) {
      if (!viewer) {
        res.status(401).end();
        return;
      }
      if (!photo.show_profile_publicly) {
        res.status(403).end();
        return;
      }
      const blocked = await query(
        `SELECT 1 FROM user_blocks
         WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)
         LIMIT 1`,
        [viewer.id, photo.user_id]
      );
      if (blocked.rowCount && blocked.rowCount > 0) {
        res.status(403).end();
        return;
      }
    }

    const safePath = resolveSafeUploadPath(photo.storage_key);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).end();
      return;
    }

    res.setHeader('Content-Type', photo.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    fs.createReadStream(safePath).pipe(res);
  } catch (err) {
    console.error('[photos/get] Error:', (err as Error).message);
    res.status(500).end();
  }
});

router.delete('/profile/photos/:id', requireAuth, async (req: AuthedRequest, res) => {
  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid photo ID.' });
    return;
  }
  try {
    const uid = req.user!.id;
    const deleted = await query<{ storage_key: string; is_primary: boolean }>(
      `DELETE FROM user_photos WHERE id = $1 AND user_id = $2 RETURNING storage_key, is_primary`,
      [id, uid]
    );
    if (!deleted.rows[0]) {
      res.status(404).json({ error: 'Photo not found.' });
      return;
    }

    const safePath = resolveSafeUploadPath(deleted.rows[0].storage_key);
    if (safePath && fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }

    if (deleted.rows[0].is_primary) {
      await query(
        `UPDATE user_photos SET is_primary = TRUE
         WHERE id = (SELECT id FROM user_photos WHERE user_id = $1 ORDER BY sort_order ASC, created_at ASC LIMIT 1)`,
        [uid]
      );
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('[photos/delete] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to delete photo.' });
  }
});

router.post('/profile/photos/:id/primary', requireAuth, async (req: AuthedRequest, res) => {
  const id = req.params.id;
  if (!isValidUuid(id)) {
    res.status(400).json({ error: 'Invalid photo ID.' });
    return;
  }
  await withTransaction(async (client) => {
    const check = await client.query(`SELECT id FROM user_photos WHERE id = $1 AND user_id = $2`, [
      id,
      req.user!.id,
    ]);
    if (!check.rows[0]) return;
    await client.query(`UPDATE user_photos SET is_primary = FALSE WHERE user_id = $1`, [req.user!.id]);
    await client.query(`UPDATE user_photos SET is_primary = TRUE, sort_order = 0 WHERE id = $1 AND user_id = $2`, [
      id,
      req.user!.id,
    ]);
  });
  res.json({ ok: true });
});

router.post('/profile/photos/reorder', requireAuth, async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.photoIds) ? req.body.photoIds : [];
  if (!ids.every((x: unknown) => typeof x === 'string' && isValidUuid(x))) {
    res.status(400).json({ error: 'Invalid photo ordering.' });
    return;
  }
  await withTransaction(async (client) => {
    for (let i = 0; i < ids.length; i++) {
      await client.query(
        `UPDATE user_photos SET sort_order = $1, is_primary = $2 WHERE id = $3 AND user_id = $4`,
        [i, i === 0, ids[i], req.user!.id]
      );
    }
  });
  res.json({ ok: true });
});

// Member public profile view (strict privacy + block checks, never returns DOB/email/password)
router.get('/members/:id', requireAuth, async (req: AuthedRequest, res) => {
  const targetId = req.params.id;
  if (!isValidUuid(targetId)) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }
  try {
    const uid = req.user!.id;
    const blockCheck = await query(
      `SELECT 1 FROM user_blocks
       WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)
       LIMIT 1`,
      [uid, targetId]
    );
    if (blockCheck.rowCount && blockCheck.rowCount > 0) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }

    type SignalRow = {
      languages: string[];
      interests: string[];
      relationship_intention: string;
      province_id: number | null;
      district_id: number | null;
      country_code: string;
    };

    const [targetRes, myRes, photosRes, matchRes] = await Promise.all([
      query<
        SignalRow & {
          id: string;
          date_of_birth: string;
          status: string;
          display_name: string;
          gender: string;
          bio: string;
          profession: string;
          education: string;
          lifestyle: string;
          preferred_connections: string[];
          hobbies: string[];
          country_name: string;
          city: string;
          show_location: boolean;
          show_online_status: boolean;
          show_profile_publicly: boolean;
          province_name: string | null;
          district_name: string | null;
          last_heartbeat_at: string | null;
        }
      >(
        `SELECT u.id, u.date_of_birth::text, u.status,
                p.display_name, p.gender, p.bio, p.profession, p.education, p.lifestyle,
                p.relationship_intention, p.preferred_connections, p.languages, p.interests, p.hobbies,
                p.country_code, p.country_name, p.province_id, p.district_id, p.city,
                p.show_location, p.show_online_status, p.show_profile_publicly,
                pr.name_en AS province_name, d.name_en AS district_name,
                up.last_heartbeat_at
         FROM users u
         INNER JOIN user_profiles p ON p.user_id = u.id
         LEFT JOIN provinces pr ON pr.id = p.province_id
         LEFT JOIN districts d ON d.id = p.district_id
         LEFT JOIN user_presence up ON up.user_id = u.id
         WHERE u.id = $1 AND u.status = 'ACTIVE'`,
        [targetId]
      ),
      query<SignalRow>(
        `SELECT languages, interests, relationship_intention, province_id, district_id, country_code
         FROM user_profiles WHERE user_id = $1`,
        [uid]
      ),
      query(
        `SELECT id, sort_order, is_primary FROM user_photos WHERE user_id = $1 ORDER BY sort_order ASC`,
        [targetId]
      ),
      query(
        `SELECT id, status FROM matches
         WHERE user_low_id = LEAST($1::uuid, $2::uuid) AND user_high_id = GREATEST($1::uuid, $2::uuid)`,
        [uid, targetId]
      ),
    ]);

    const t = targetRes.rows[0];
    if (!t || (!t.show_profile_publicly && targetId !== uid && !isStaffRole(req.user!.role))) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }

    const isOnline =
      t.show_online_status &&
      t.last_heartbeat_at &&
      Date.now() - new Date(t.last_heartbeat_at).getTime() < 3 * 60_000;

    res.json({
      member: {
        id: t.id,
        display_name: t.display_name,
        age: calculateAge(t.date_of_birth),
        gender: t.gender,
        bio: t.bio,
        profession: t.profession,
        education: t.education,
        lifestyle: t.lifestyle,
        relationship_intention: t.relationship_intention,
        preferred_connections: t.preferred_connections,
        languages: t.languages,
        interests: t.interests,
        hobbies: t.hobbies,
        country_name: t.show_location ? t.country_name : null,
        province_name: t.show_location ? t.province_name : null,
        district_name: t.show_location ? t.district_name : null,
        city: t.show_location ? t.city : null,
        is_online: isOnline,
        photos: photosRes.rows,
        matchStatus: matchRes.rows[0]?.status || null,
        sharedSignals: myRes.rows[0] ? buildSharedSignals(myRes.rows[0], t) : null,
      },
    });
  } catch (err) {
    console.error('[members/get] Error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to load member profile.' });
  }
});

export default router;
