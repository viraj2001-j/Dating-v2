import fs from 'fs';
import path from 'path';
import { closePool, withTransaction } from './pool.ts';

async function runMigration() {
  const schemaPath = path.resolve(process.cwd(), 'server/db/schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  console.log('[migrate] Connecting to Neon PostgreSQL...');
  await withTransaction(async (client) => {
    await client.query(sql);
  });
  console.log('[migrate] Schema migration applied safely (idempotent, no tables dropped).');
}

const isDirectRun = process.argv[1]?.includes('migrate.ts');
if (isDirectRun) {
  runMigration()
    .then(() => closePool())
    .catch(async (err) => {
      console.error('[migrate] Failed:', err.message);
      await closePool();
      process.exit(1);
    });
}

export { runMigration };
