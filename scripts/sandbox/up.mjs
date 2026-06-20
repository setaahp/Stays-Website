#!/usr/bin/env node
import { join } from 'node:path';
import { loadSandboxConfig, REPO_ROOT, run } from './lib.mjs';

const cfg = loadSandboxConfig();
const composeFile = join(REPO_ROOT, 'docker-compose.sandbox.yml');

console.log(`▶ بالا آوردن PostgreSQL روی پورت ${cfg.SANDBOX_PG_PORT} و Redis روی ${cfg.SANDBOX_REDIS_PORT}…`);
run('docker', ['compose', '-f', composeFile, 'up', '-d'], {
  env: { ...process.env, ...cfg },
});
