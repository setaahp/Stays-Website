/**
 * b. Login → protected OK → logout → same token must 401.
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

const acct = await createFixtureUser({ email: uniqueEmail('logout') });
const token = acct.token;

const before = await staysFetch('/auth/me', { token });
if (before.status !== 200) fail('logout-before', `expected 200 got ${before.status}`);
pass('logout-before', '/auth/me 200 with token');

const logout = await staysFetch('/auth/logout', {
  method: 'POST',
  token,
  body: { refresh_token: acct.refresh_token },
});
if (logout.status !== 200) fail('logout-call', `expected 200 got ${logout.status}`);

const after = await staysFetch('/auth/me', { token });
if (after.status !== 401) {
  fail('logout-denylist', `expected 401 after logout, got ${after.status} — denylist may be broken`);
}
pass('logout-denylist', 'revoked access token rejected with 401');

console.log('PASS verify-server-logout');
