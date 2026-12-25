import { DEFAULT_CHAT_ROOMS, SRI_LANKA_DISTRICTS, SRI_LANKA_PROVINCES } from './geoData.ts';
import { closePool, withTransaction } from './pool.ts';
import { hashPassword } from '../lib/security.ts';

export async function runSeed() {
  console.log('[seed] Seeding verified Sri Lankan geography, rooms, and default settings...');
  await withTransaction(async (client) => {
    for (const p of SRI_LANKA_PROVINCES) {
      await client.query(
        `INSERT INTO provinces (id, code, name_en, name_si, name_ta)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           code = EXCLUDED.code,
           name_en = EXCLUDED.name_en,
           name_si = EXCLUDED.name_si,
           name_ta = EXCLUDED.name_ta`,
        [p.id, p.code, p.name_en, p.name_si, p.name_ta]
      );
    }

    for (const d of SRI_LANKA_DISTRICTS) {
      await client.query(
        `INSERT INTO districts (id, province_id, code, name_en, name_si, name_ta)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           province_id = EXCLUDED.province_id,
           code = EXCLUDED.code,
           name_en = EXCLUDED.name_en,
           name_si = EXCLUDED.name_si,
           name_ta = EXCLUDED.name_ta`,
        [d.id, d.province_id, d.code, d.name_en, d.name_si, d.name_ta]
      );
    }

    for (const room of DEFAULT_CHAT_ROOMS) {
      await client.query(
        `INSERT INTO chat_rooms
          (slug, category, name_en, name_si, name_ta, description_en, description_si, description_ta, rules_en, slow_mode_seconds)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (slug) DO NOTHING`,
        [
          room.slug,
          room.category,
          room.name_en,
          room.name_si,
          room.name_ta,
          room.description_en,
          room.description_si,
          room.description_ta,
          room.rules_en,
          room.slow_mode_seconds,
        ]
      );
    }

    const defaultSettings: Array<[string, unknown]> = [
      ['registration_enabled', true],
      ['discovery_enabled', true],
      ['random_chat_enabled', true],
      ['chatrooms_enabled', true],
      ['maintenance_mode', false],
      [
        'community_guidelines',
        'Treat every member with dignity and respect. No harassment, scams, impersonation, financial requests, or underage accounts. Protect your privacy.',
      ],
    ];

    for (const [key, value] of defaultSettings) {
      await client.query(
        `INSERT INTO platform_settings (key, value)
         VALUES ($1, $2::jsonb)
         ON CONFLICT (key) DO NOTHING`,
        [key, JSON.stringify(value)]
      );
    }

    // Optional env-driven initial administrator (never overwrites existing admin)
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (adminEmail && adminPassword && adminPassword.length >= 10) {
      const existing = await client.query(
        `SELECT id FROM users WHERE role IN ('SUPER_ADMIN', 'ADMIN') LIMIT 1`
      );
      if (existing.rowCount === 0) {
        const hash = hashPassword(adminPassword);
        const inserted = await client.query(
          `INSERT INTO users (email, password_hash, role, status, date_of_birth, preferred_locale, terms_accepted_at, privacy_accepted_at)
           VALUES ($1, $2, 'SUPER_ADMIN', 'ACTIVE', '1990-01-01', 'en', NOW(), NOW())
           ON CONFLICT (email) DO NOTHING
           RETURNING id`,
          [adminEmail, hash]
        );
        if (inserted.rows[0]) {
          await client.query(
            `INSERT INTO user_profiles (user_id, display_name, bio, profile_completed, show_in_discovery, show_profile_publicly)
             VALUES ($1, 'Platform Administrator', 'Site administration account.', FALSE, FALSE, FALSE)`,
            [inserted.rows[0].id]
          );
          await client.query(
            `INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id, details)
             VALUES ($1, 'ADMIN_SEED_CREATED', 'USER', $1, $2::jsonb)`,
            [inserted.rows[0].id, JSON.stringify({ source: 'seed_env' })]
          );
          console.log('[seed] Initial SUPER_ADMIN created from environment variables.');
        }
      } else {
        console.log('[seed] Existing admin found; refusing to overwrite.');
      }
    }
  });
  console.log('[seed] Reference seed completed (0 fake users created).');
}

const isDirectRun = process.argv[1]?.includes('seed.ts');
if (isDirectRun) {
  runSeed()
    .then(() => closePool())
    .catch(async (err) => {
      console.error('[seed] Failed:', err.message);
      await closePool();
      process.exit(1);
    });
}
