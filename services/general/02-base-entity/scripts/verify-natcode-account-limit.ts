/**
 * Verify base-entity per-account limiter keys on natcode across different IPs.
 * 10 attempts, same natcode, rotating X-Forwarded-For → account limit (max 5) must fire.
 * Mounts only the account limiter so the result proves account grouping (not IP).
 */
import express from 'express';
import { loginAccountLimiter } from '../src/middleware/rateLimits.ts';

const app = express();
app.use(express.json());
app.post('/login', loginAccountLimiter, (_req, res) => {
  res.status(401).json({ ok: false, message: 'fail' });
});

const server = app.listen(0, async () => {
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('no port');
  const { port } = addr;
  const natcode = '0012345678';
  const results: Array<{ i: number; ip: string; status: number; limit?: string }> = [];

  for (let i = 0; i < 10; i++) {
    const ip = `203.0.113.${i + 1}`; // unique IP each attempt (ignored by account key)
    const res = await fetch(`http://127.0.0.1:${port}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': ip,
      },
      body: JSON.stringify({ natcode, password: 'wrong' }),
    });
    const json = (await res.json()) as { code?: string; limit?: string };
    results.push({ i, ip, status: res.status, limit: json.limit });
  }

  console.log(JSON.stringify(results, null, 2));

  const firstFive = results.slice(0, 5);
  const rest = results.slice(5);
  const ok =
    firstFive.every((r) => r.status === 401) &&
    rest.every((r) => r.status === 429 && r.limit === 'be_login_account');

  // Control: different natcode must not be blocked by the previous account bucket.
  const other = await fetch(`http://127.0.0.1:${port}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.1' },
    body: JSON.stringify({ natcode: '0099999999', password: 'wrong' }),
  });

  server.close();
  if (!ok || other.status !== 401) {
    console.error(
      'FAIL: expected 5×401 then 429 be_login_account across distinct IPs, and a different natcode still 401',
      { ok, other: other.status },
    );
    process.exit(1);
  }
  console.log('OK: per-account natcode limit triggers across different IPs');
});
