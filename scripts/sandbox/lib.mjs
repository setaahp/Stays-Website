#!/usr/bin/env node
/**
 * ابزار مشترک اسکریپت‌های sandbox
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(__dirname, '../..');

function hasLocalPsql() {
  const res = spawnSync('psql', ['--version'], { stdio: 'pipe', encoding: 'utf8' });
  return res.status === 0;
}

function sandboxPgContainer(cfg) {
  return cfg.SANDBOX_PG_CONTAINER || 'integrated-systems-pg-sandbox';
}

export function loadSandboxConfig() {
  const defaultsPath = join(__dirname, 'config.defaults.env');
  const localPath = join(__dirname, 'config.local.env');
  const env = { ...process.env };

  for (const file of [defaultsPath, localPath]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (!(key in env)) env[key] = val;
    }
  }
  return env;
}

export function pgUrl(cfg, dbName) {
  const host = cfg.SANDBOX_PG_HOST || '127.0.0.1';
  const port = cfg.SANDBOX_PG_PORT || '5433';
  const user = encodeURIComponent(cfg.SANDBOX_PG_USER || 'postgres');
  const pass = encodeURIComponent(cfg.SANDBOX_PG_PASSWORD || 'sandbox-dev');
  return `postgresql://${user}:${pass}@${host}:${port}/${dbName}`;
}

export function psqlEnv(cfg) {
  return {
    ...process.env,
    PGPASSWORD: cfg.SANDBOX_PG_PASSWORD || 'sandbox-dev',
    PGHOST: cfg.SANDBOX_PG_HOST || '127.0.0.1',
    PGPORT: String(cfg.SANDBOX_PG_PORT || '5433'),
    PGUSER: cfg.SANDBOX_PG_USER || 'postgres',
  };
}

export function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    cwd: REPO_ROOT,
    ...opts,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function runPsql(cfg, args, { input } = {}) {
  if (hasLocalPsql()) {
    const env = psqlEnv(cfg);
    const res = spawnSync('psql', args, {
      env,
      stdio: input ? ['pipe', 'inherit', 'inherit'] : 'inherit',
      encoding: input ? 'utf8' : undefined,
      input,
    });
    if (res.status !== 0) process.exit(res.status ?? 1);
    return;
  }

  // fallback: اگر psql در PATH نیست، داخل کانتینر postgres اجرا می‌کنیم
  const container = sandboxPgContainer(cfg);
  const dockerArgs = ['exec', '-i', container, 'psql', '-U', cfg.SANDBOX_PG_USER || 'postgres', ...args];
  const res = spawnSync('docker', dockerArgs, {
    stdio: input ? ['pipe', 'inherit', 'inherit'] : 'inherit',
    encoding: input ? 'utf8' : undefined,
    input,
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

export function runPsqlFile(cfg, dbName, sqlPath) {
  if (hasLocalPsql()) {
    const env = psqlEnv(cfg);
    run('psql', ['-v', 'ON_ERROR_STOP=1', '-d', dbName, '-f', sqlPath], { env });
    return;
  }

  // psql داخل کانتینر به فایل‌های روی میزبان دسترسی ندارد؛ پس از stdin تغذیه می‌کنیم
  const sql = readFileSync(sqlPath, 'utf8');
  runPsql(cfg, ['-v', 'ON_ERROR_STOP=1', '-d', dbName], { input: sql });
}

/** ایجاد دیتابیس در صورت نبود — بدون \\gexec (با psql -c کار نمی‌کند) */
export function ensureDatabase(cfg, dbName) {
  const query = `SELECT 1 FROM pg_database WHERE datname = '${dbName}'`;

  if (hasLocalPsql()) {
    const env = psqlEnv(cfg);
    const check = spawnSync('psql', ['-d', 'postgres', '-tAc', query], { env, encoding: 'utf8' });
    if (check.status !== 0) process.exit(check.status ?? 1);
    if (check.stdout?.trim() === '1') {
      console.log(`  ✓ ${dbName} (موجود)`);
      return;
    }
    console.log(`  + ایجاد ${dbName}…`);
    run('psql', ['-d', 'postgres', '-c', `CREATE DATABASE ${dbName}`], { env });
    return;
  }

  const container = sandboxPgContainer(cfg);
  const check = spawnSync(
    'docker',
    ['exec', container, 'psql', '-U', cfg.SANDBOX_PG_USER || 'postgres', '-d', 'postgres', '-tAc', query],
    { encoding: 'utf8' },
  );
  if (check.status !== 0) process.exit(check.status ?? 1);
  if (check.stdout?.trim() === '1') {
    console.log(`  ✓ ${dbName} (موجود)`);
    return;
  }
  console.log(`  + ایجاد ${dbName}…`);
  run('docker', [
    'exec',
    container,
    'psql',
    '-U',
    cfg.SANDBOX_PG_USER || 'postgres',
    '-d',
    'postgres',
    '-c',
    `CREATE DATABASE ${dbName}`,
  ]);
}

export async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

export async function waitForPostgres(cfg, attempts = 40) {
  for (let i = 0; i < attempts; i++) {
    if (hasLocalPsql()) {
      const env = psqlEnv(cfg);
      const res = spawnSync('psql', ['-d', 'postgres', '-c', 'SELECT 1'], {
        env,
        stdio: 'pipe',
        encoding: 'utf8',
      });
      if (res.status === 0) return;
    } else {
      const container = sandboxPgContainer(cfg);
      const res = spawnSync(
        'docker',
        [
          'exec',
          container,
          'psql',
          '-U',
          cfg.SANDBOX_PG_USER || 'postgres',
          '-d',
          'postgres',
          '-c',
          'SELECT 1',
        ],
        {
          stdio: 'pipe',
          encoding: 'utf8',
        },
      );
      if (res.status === 0) return;
    }
    await sleep(500);
  }
  console.error('PostgreSQL sandbox آماده نشد. docker compose را بررسی کنید.');
  process.exit(1);
}
