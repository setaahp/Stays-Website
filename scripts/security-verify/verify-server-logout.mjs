/**
 * b. Login → protected OK → logout → same token must 401.
 */
import {
  ensureStaysUp,
  fail,
  pass,
  staysFetch,
  uniqueEmail,
} from './_helpers.mjs';

await ensureStaysUp();

const email = uniqueEmail('logout');
const password = 'VerifyPass1!';

const login = await staysFetch('/auth/login', {
  method: 'POST',
  body: { login: email, password: password },
});
if (login.status !== 401 && login.status !== 201 && login.status !== 200) {
  // user may not exist — register first
}
const reg = await staysFetch('/auth/register', {
  method: 'POST',
  body: { email, password, full_name: 'Security Verify' },
});
if (reg.status !== 201) fail('logout-register', `expected 201 got ${reg.status}`);
const token = reg.json?.access_token ?? reg.json?.token;
const cookieHeader = reg.setCookies?.length ? reg.setCookies.join('; ') : '';

const before = await staysFetch('/auth/me', { token });
if (before.status !== 200) fail('logout-before', `expected 200 got ${before.status}`);
pass('logout-before', '/auth/me 200 with token');

const logout = await staysFetch('/auth/logout', {
  method: 'POST',
  token,
  headers: cookieHeader ? { Cookie: cookieHeader } : {},
  body: {},
});
if (logout.status !== 200) fail('logout-call', `expected 200 got ${logout.status}`);

const after = await staysFetch('/auth/me', { token });
if (after.status !== 401) {
  fail('logout-denylist', `expected 401 after logout, got ${after.status} — denylist may be broken`);
}
pass('logout-denylist', 'revoked access token rejected with 401');

console.log('PASS verify-server-logout');
