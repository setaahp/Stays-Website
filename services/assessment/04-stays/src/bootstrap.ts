/**
 * First import from index.ts — loads dotenv then hard-fails on weak secrets /
 * unsafe payment config before any route modules are evaluated.
 */
import 'dotenv/config';
import { assertStaysJwtSecretConfigured } from './lib/jwtSecret.js';
import { assertStaysUploadSecretConfigured } from './lib/uploadSecret.js';
import { assertZarinpalSandboxSafeForProduction } from './lib/zarinpalConfig.js';
import { warnIfPaymentModeDemoInProduction } from './lib/demoSandbox.js';

assertStaysJwtSecretConfigured();
assertStaysUploadSecretConfigured();
assertZarinpalSandboxSafeForProduction();
warnIfPaymentModeDemoInProduction();
