/**
 * c. 6 rapid failed logins → 6th is 429 with Retry-After (account limiter).
 * Uses createFixtureUser so setup does not burn login_ip budget.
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

const email = uniqueEmail('ratelimit');
await createFixtureUser({ email, password: 'CorrectPass1!' });

const results = [];
for (let i = 0; i < 6; i++) {
  const { res, status, json } = await staysFetch('/auth/login', {
    method: 'POST',
    body: { login: email, password: 'WrongPassword!!!' },
  });
  results.push({
    i: i + 1,
    status,
    retry: res.headers.get('Retry-After'),
    code: json?.code,
    limit: json?.limit,
  });
}

console.log(JSON.stringify(results, null, 2));

const first5 = results.slice(0, 5);
const sixth = results[5];
if (!first5.every((r) => r.status === 401)) {
  fail('login-rate-limit', `first 5 should be 401, got ${JSON.stringify(first5)}`);
}
if (sixth.status !== 429 || !sixth.retry) {
  fail('login-rate-limit', `6th should be 429+Retry-After, got ${JSON.stringify(sixth)}`);
}
pass('login-rate-limit', `6th=429 Retry-After=${sixth.retry} limit=${sixth.limit}`);
console.log('PASS verify-login-rate-limit');
