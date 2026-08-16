/**
 * e. Forged X-User-* without valid gateway signature must be rejected by base-entity.
 */
import { ensureBaseEntityUp, fail, pass, BE_API } from './_helpers.mjs';

await ensureBaseEntityUp();

const res = await fetch(`${BE_API}/auth/me`, {
  headers: {
    'X-User-Id': '999999',
    'X-User-Roles': 'roles.admin',
    'X-User-Role': 'roles.admin',
  },
});
const json = await res.json().catch(() => ({}));
console.log({ status: res.status, body: json });

if (res.status !== 401 && res.status !== 403) {
  fail('forged-gateway-header', `expected 401/403, got ${res.status}`);
}
pass('forged-gateway-header', `rejected with ${res.status}`);
console.log('PASS verify-forged-gateway-header');
