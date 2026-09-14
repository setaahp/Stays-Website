/**
 * First import from index.ts — loads dotenv then hard-fails on weak secrets /
 * unsafe payment config before any route modules are evaluated.
 */
import dotenv from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const staysEnvPath = resolve(here, '../../.env');
const rootEnvPath = resolve(here, '../../../../.env');

dotenv.config({ path: staysEnvPath });

/** Fill blank/missing keys from repo-root .env without overriding real values. */
function fillBlankEnvFromFile(path: string): void {
  if (!existsSync(path)) return;
  const text = readFileSync(path, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    const current = process.env[key];
    if ((current == null || current.trim() === '') && value.trim() !== '') {
      process.env[key] = value;
    }
  }
}

fillBlankEnvFromFile(rootEnvPath);

import { assertStaysJwtSecretConfigured } from './lib/jwtSecret.js';
import { assertStaysUploadSecretConfigured } from './lib/uploadSecret.js';
import { assertZarinpalSandboxSafeForProduction } from './lib/zarinpalConfig.js';
import { warnIfPaymentModeDemoInProduction } from './lib/demoSandbox.js';
import { assertProductionEnvConfigured } from './lib/productionEnv.js';

assertStaysJwtSecretConfigured();
assertStaysUploadSecretConfigured();
assertZarinpalSandboxSafeForProduction();
warnIfPaymentModeDemoInProduction();
assertProductionEnvConfigured();
