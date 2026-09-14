import { ensureDatabaseReady, pool } from '../db.js';

async function main(): Promise<void> {
  await ensureDatabaseReady();
  console.log('[stays] db:init — schema + reforms_v1–v8 applied');
}

main()
  .catch((err) => {
    console.error('[stays] db:init failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
