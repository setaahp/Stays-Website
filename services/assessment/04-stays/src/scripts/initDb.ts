import { ensureDatabaseReady, pool } from '../db.js';

async function main(): Promise<void> {
  await ensureDatabaseReady();
  console.log('[stays] db:init — schema.sql + reforms_v1.sql + reforms_v2_iran.sql applied');
}

main()
  .catch((err) => {
    console.error('[stays] db:init failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
