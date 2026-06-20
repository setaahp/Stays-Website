import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveInternshipAccessDenial } from './internshipAccess.js';

describe('resolveInternshipAccessDenial', () => {
  it('allows when final roles remain', () => {
    const before = ['roles.admin@IR2O2O8OhO3w'];
    const afterVoc = before;
    const afterFinal = before;
    assert.deepEqual(resolveInternshipAccessDenial(before, afterVoc, afterFinal), { deny: false });
  });

  it('student grade denial when vocational roles remain but all student roles dropped', () => {
    const before = ['roles.student@IR2O2O8OhO3w'];
    const afterVoc = before;
    const afterFinal: string[] = [];
    const d = resolveInternshipAccessDenial(before, afterVoc, afterFinal);
    assert.equal(d.deny, true);
    assert.equal(d.code, 'INTERNSHIP_STUDENT_ELIGIBILITY_REQUIRED');
  });

  it('vocational denial when vocational filter emptied relevant roles', () => {
    const before = ['roles.student@IR2O2O8OhO3w'];
    const afterVoc: string[] = [];
    const afterFinal: string[] = [];
    const d = resolveInternshipAccessDenial(before, afterVoc, afterFinal);
    assert.equal(d.deny, true);
    assert.equal(d.code, 'INTERNSHIP_VOCATIONAL_SCHOOL_REQUIRED');
  });
});
