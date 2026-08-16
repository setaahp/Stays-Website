/**
 * d. Nonexistent email vs real+wrong password — identical status/message + similar timing.
 */
import {
  createFixtureUser,
  ensureStaysUp,
  fail,
  pass,
  staysFetch,
  uniqueEmail,
} from './_helpers.mjs';

await ensureStaysUp();

const realEmail = uniqueEmail('enum-real');
await createFixtureUser({ email: realEmail, password: 'CorrectPass1!' });
const fakeEmail = uniqueEmail('enum-missing');

async function timedLogin(email) {
  const t0 = performance.now();
  const { status, json } = await staysFetch('/auth/login', {
    method: 'POST',
    body: { login: email, password: 'DefinitelyWrong!!!' },
  });
  const ms = performance.now() - t0;
  return { status, error: json?.error, ms };
}

await timedLogin(fakeEmail);

const samplesMissing = [];
const samplesWrong = [];
for (let i = 0; i < 3; i++) {
  samplesMissing.push(await timedLogin(fakeEmail));
  samplesWrong.push(await timedLogin(realEmail));
}

const missing = samplesMissing[0];
const wrong = samplesWrong[0];

if (missing.status !== wrong.status) {
  fail('user-enum-status', `status missing=${missing.status} wrong=${wrong.status}`);
}
if (missing.error !== wrong.error) {
  fail('user-enum-message', `error missing=${JSON.stringify(missing.error)} wrong=${JSON.stringify(wrong.error)}`);
}
if (missing.status !== 401 || missing.error !== 'Invalid credentials') {
  fail('user-enum-shape', `expected 401 Invalid credentials, got ${missing.status} ${missing.error}`);
}

const avg = (xs) => xs.reduce((a, b) => a + b.ms, 0) / xs.length;
const a = avg(samplesMissing);
const b = avg(samplesWrong);
const ratio = Math.max(a, b) / Math.max(1, Math.min(a, b));
console.log({ missingAvgMs: Math.round(a), wrongAvgMs: Math.round(b), ratio: Number(ratio.toFixed(2)) });
if (ratio > 3) {
  fail('user-enum-timing', `timing ratio ${ratio.toFixed(2)} too large (possible enumeration)`);
}

pass('user-enumeration', `status=${missing.status} message="${missing.error}" ratio=${ratio.toFixed(2)}`);
console.log('PASS verify-user-enumeration');
