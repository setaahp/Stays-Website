/**
 * Verify demo sandbox gate for /demo/guide and requireDemoSandbox middleware.
 */
import express from 'express';
import { requireDemoSandbox } from '../src/middleware/requireDemoSandbox.ts';
import { demoSandboxAllowed, warnIfPaymentModeDemoInProduction } from '../src/lib/demoSandbox.ts';

async function withEnv(
  env: { NODE_ENV?: string; PAYMENT_MODE?: string },
  fn: () => Promise<void>,
): Promise<void> {
  const prev = { NODE_ENV: process.env.NODE_ENV, PAYMENT_MODE: process.env.PAYMENT_MODE };
  if (env.NODE_ENV === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = env.NODE_ENV;
  if (env.PAYMENT_MODE === undefined) delete process.env.PAYMENT_MODE;
  else process.env.PAYMENT_MODE = env.PAYMENT_MODE;
  try {
    await fn();
  } finally {
    if (prev.NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prev.NODE_ENV;
    if (prev.PAYMENT_MODE === undefined) delete process.env.PAYMENT_MODE;
    else process.env.PAYMENT_MODE = prev.PAYMENT_MODE;
  }
}

async function hitGuide(expectedStatus: number, label: string): Promise<void> {
  const app = express();
  app.get('/guide', requireDemoSandbox, (_req, res) => res.json({ ok: true, password: 'secret' }));
  await new Promise<void>((resolve, reject) => {
    const server = app.listen(0, async () => {
      try {
        const addr = server.address();
        if (!addr || typeof addr === 'string') throw new Error('no port');
        const res = await fetch(`http://127.0.0.1:${addr.port}/guide`);
        const json = (await res.json()) as { ok?: boolean; password?: string; error?: string };
        if (res.status !== expectedStatus) {
          throw new Error(`${label}: expected ${expectedStatus}, got ${res.status} ${JSON.stringify(json)}`);
        }
        if (expectedStatus === 404 && json.password) {
          throw new Error(`${label}: 404 must not leak demo password`);
        }
        if (expectedStatus === 200 && !json.ok) {
          throw new Error(`${label}: expected ok body`);
        }
        console.log(`OK ${label} → ${res.status}`);
        server.close();
        resolve();
      } catch (e) {
        server.close();
        reject(e);
      }
    });
  });
}

await withEnv({ NODE_ENV: 'production', PAYMENT_MODE: 'demo' }, async () => {
  if (demoSandboxAllowed()) throw new Error('production+demo must be blocked');
  await hitGuide(404, 'production + PAYMENT_MODE=demo');
  let threw = false;
  try {
    warnIfPaymentModeDemoInProduction();
  } catch {
    threw = true;
  }
  if (!threw) throw new Error('production + PAYMENT_MODE=demo must hard-fail boot');
});

await withEnv({ NODE_ENV: 'development', PAYMENT_MODE: 'stripe' }, async () => {
  if (demoSandboxAllowed()) throw new Error('dev without PAYMENT_MODE=demo must be blocked');
  await hitGuide(404, 'development + PAYMENT_MODE=stripe');
});

await withEnv({ NODE_ENV: 'development', PAYMENT_MODE: 'demo' }, async () => {
  if (!demoSandboxAllowed()) throw new Error('dev+demo must be allowed');
  await hitGuide(200, 'development + PAYMENT_MODE=demo');
});

console.log('OK demo sandbox gate verified');
