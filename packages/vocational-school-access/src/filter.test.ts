import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filterVocationalSchoolScopedRoles } from './filter.js';

describe('filterVocationalSchoolScopedRoles', () => {
  it('keeps non-school roles unchanged', async () => {
    const roles = ['apps.internship.roles.hq@IR2O2'];
    const out = await filterVocationalSchoolScopedRoles(roles, async () => new Set());
    assert.deepEqual(out, roles);
  });

  it('drops non-vocational school admin/student', async () => {
    const roles = [
      'roles.admin@IR2O2O8OhO3w',
      'roles.student@IR2O2O8OhO3w',
      'apps.internship.roles.region-expert@IR2O2O8Oh',
    ];
    const out = await filterVocationalSchoolScopedRoles(roles, async () => new Set());
    assert.deepEqual(out, ['apps.internship.roles.region-expert@IR2O2O8Oh']);
  });

  it('keeps vocational school roles when path resolves', async () => {
    const vocPath = 'IR2O2O8OhO3w';
    const roles = [`roles.admin@${vocPath}`, `roles.student@${vocPath}`];
    const out = await filterVocationalSchoolScopedRoles(roles, async () => new Set([vocPath]));
    assert.deepEqual(out, roles);
  });
});
