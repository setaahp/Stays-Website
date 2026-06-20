#!/usr/bin/env node
import { join } from 'node:path';
import { loadSandboxConfig, REPO_ROOT, run } from './lib.mjs';

const cfg = loadSandboxConfig();
run('docker', ['compose', '-f', join(REPO_ROOT, 'docker-compose.sandbox.yml'), 'down'], {
  env: { ...process.env, ...cfg },
});
