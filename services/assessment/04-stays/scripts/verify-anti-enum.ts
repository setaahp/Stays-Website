/**
 * Anti-enumeration: nonexistent email vs existing+wrong password must match status/body
 * and both must take roughly the same time (bcrypt always runs).
 */
import bcrypt from 'bcrypt';
import { passwordsMatchAntiEnum, INVALID_CREDENTIALS } from '../src/lib/authCredentials.ts';

async function timeMs(fn: () => Promise<unknown>): Promise<number> {
  const t0 = performance.now();
  await fn();
  return performance.now() - t0;
}

const realHash = await bcrypt.hash('correct-password-xyz', 10);

const missing = await passwordsMatchAntiEnum('wrong-password', null);
const wrong = await passwordsMatchAntiEnum('wrong-password', realHash);
const ok = await passwordsMatchAntiEnum('correct-password-xyz', realHash);

if (missing !== false || wrong !== false || ok !== true) {
  console.error('FAIL match results', { missing, wrong, ok });
  process.exit(1);
}

// Warm dummy hash cache
await passwordsMatchAntiEnum('warm', null);

const samplesMissing: number[] = [];
const samplesWrong: number[] = [];
for (let i = 0; i < 5; i++) {
  samplesMissing.push(await timeMs(() => passwordsMatchAntiEnum('wrong-password', null)));
  samplesWrong.push(await timeMs(() => passwordsMatchAntiEnum('wrong-password', realHash)));
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const a = avg(samplesMissing);
const b = avg(samplesWrong);
const ratio = Math.max(a, b) / Math.min(a, b);

console.log({
  INVALID_CREDENTIALS,
  missingAvgMs: Math.round(a),
  wrongAvgMs: Math.round(b),
  ratio: Number(ratio.toFixed(2)),
});

// bcrypt cost 10 is typically ~50–150ms; ratio should stay near 1 (allow 3× slack for noise).
if (ratio > 3) {
  console.error('FAIL timing ratio too high — possible enumeration via response time');
  process.exit(1);
}

console.log('OK anti-enum: same boolean result path + comparable bcrypt timing');
