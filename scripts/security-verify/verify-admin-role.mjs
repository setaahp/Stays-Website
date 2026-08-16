/**
 * a. Register two accounts (plain + "admin"-looking email); assert is_admin/is_host false.
 */
import { ensureStaysUp, fail, pass, registerUser, staysFetch, uniqueEmail } from './_helpers.mjs';

await ensureStaysUp();

const plain = await registerUser({ email: uniqueEmail('plain') });
const spoof = await registerUser({
  email: `admin_${Date.now()}@stays.demo`,
  full_name: 'Fake Admin Spoof',
});

for (const [label, acct] of [
  ['plain', plain],
  ['admin-pattern', spoof],
]) {
  if (acct.user?.is_admin || acct.user?.is_host) {
    fail('admin-role-register', `${label} elevated at register: ${JSON.stringify(acct.user)}`);
  }
  const { status, json } = await staysFetch('/auth/me', { token: acct.token });
  if (status !== 200) fail('admin-role-me', `${label} /me status=${status}`);
  const u = json.user || json;
  if (u.is_admin || u.is_host) {
    fail('admin-role-me', `${label} elevated on /me: ${JSON.stringify({ is_admin: u.is_admin, is_host: u.is_host })}`);
  }
  pass('admin-role', `${label} is_admin=false is_host=false (${u.email || acct.email})`);
}

console.log('PASS verify-admin-role');
