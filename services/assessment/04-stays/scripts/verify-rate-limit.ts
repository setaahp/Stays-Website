/**
 * Smoke-test login account limiter: 5 OK then 429 + Retry-After.
 */
import express from 'express';
import { loginAccountLimiter } from '../src/middleware/rateLimits.ts';

const app = express();
app.use(express.json());
app.post('/login', loginAccountLimiter, (_req, res) => res.json({ ok: true }));

const server = app.listen(0, async () => {
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('no port');
  const { port } = addr;
  const body = JSON.stringify({ login: 'rl-verify@example.com', password: 'x' });
  const results: Array<{ status: number; retry: string | null; code?: string; limit?: string }> = [];
  for (let i = 0; i < 6; i++) {
    const res = await fetch(`http://127.0.0.1:${port}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    const json = (await res.json()) as { code?: string; limit?: string };
    results.push({
      status: res.status,
      retry: res.headers.get('Retry-After'),
      code: json.code,
      limit: json.limit,
    });
  }
  console.log(JSON.stringify(results, null, 2));
  const last = results[5];
  const ok =
    results.slice(0, 5).every((r) => r.status === 200) &&
    last.status === 429 &&
    Boolean(last.retry) &&
    last.code === 'RATE_LIMITED';
  server.close();
  if (!ok) {
    console.error('FAIL');
    process.exit(1);
  }
  console.log('OK login account limiter: 5×200 then 429 + Retry-After');
});
