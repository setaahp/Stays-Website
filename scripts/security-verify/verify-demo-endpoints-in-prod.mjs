/**
 * h. In production (+ even with PAYMENT_MODE=demo), /auth/verify and /demo/guide → 404.
 */
import express from 'express';
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const staysRoot = resolve(ROOT, 'services/assessment/04-stays');

const prev = {
  NODE_ENV: process.env.NODE_ENV,
  PAYMENT_MODE: process.env.PAYMENT_MODE,
};

function restoreEnv() {
  if (prev.NODE_ENV === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = prev.NODE_ENV;
  if (prev.PAYMENT_MODE === undefined) delete process.env.PAYMENT_MODE;
  else process.env.PAYMENT_MODE = prev.PAYMENT_MODE;
}

process.env.NODE_ENV = 'production';
process.env.PAYMENT_MODE = 'demo';

const { requireDemoSandbox } = await import(
  pathToFileURL(resolve(staysRoot, 'src/middleware/requireDemoSandbox.ts')).href
);
const { demoSandboxAllowed } = await import(
  pathToFileURL(resolve(staysRoot, 'src/lib/demoSandbox.ts')).href
);

if (demoSandboxAllowed()) {
  restoreEnv();
  console.error('FAIL demo-prod-gate — sandbox should be blocked in production');
  process.exit(1);
}

const app = express();
app.post('/auth/verify', requireDemoSandbox, (_req, res) => res.json({ ok: true, leaked: true }));
app.get('/demo/guide', requireDemoSandbox, (_req, res) =>
  res.json({ ok: true, password: 'should-not-leak' }),
);

await new Promise((resolvePromise, reject) => {
  const server = app.listen(0, async () => {
    try {
      const { port } = server.address();
      for (const [method, path] of [
        ['POST', '/auth/verify'],
        ['GET', '/demo/guide'],
      ]) {
        const res = await fetch(`http://127.0.0.1:${port}${path}`, { method });
        const json = await res.json();
        if (res.status !== 404) {
          throw new Error(`${path} expected 404 got ${res.status}`);
        }
        if (json.password || json.leaked) {
          throw new Error(`${path} leaked demo payload under production`);
        }
        console.log(`PASS demo-prod ${path} → 404`);
      }
      server.close();
      restoreEnv();
      resolvePromise();
    } catch (e) {
      server.close();
      restoreEnv();
      reject(e);
    }
  });
});

console.log('PASS verify-demo-endpoints-in-prod');
