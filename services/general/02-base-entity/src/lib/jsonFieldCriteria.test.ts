import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSqlAndBindForJsonCriteria,
  matchesJsonFieldCriteria,
} from './jsonFieldCriteria.js';

describe('jsonFieldCriteria', () => {
  it('matches meta year block in memory', () => {
    const yearBlock = { grade: 11, status: 1 };
    assert.equal(
      matchesJsonFieldCriteria(yearBlock, [{ field: 'grade', op: 'in', value: [11, 12] }]),
      true,
    );
    assert.equal(
      matchesJsonFieldCriteria(yearBlock, [{ field: 'grade', op: 'in', value: [10] }]),
      false,
    );
  });

  it('builds SQL for sida2 stagetype_id in', () => {
    const { sql, bind } = buildSqlAndBindForJsonCriteria('o.sida2', [], [
      { field: 'stagetype_id', op: 'in', value: [12, 15] },
    ]);
    assert.match(sql, /stagetype_id/);
    assert.deepEqual(bind, [12, 15]);
  });

  it('builds SQL for meta year grade', () => {
    const { sql, bind } = buildSqlAndBindForJsonCriteria('pop.meta', ['1404'], [
      { field: 'grade', op: 'in', value: [11, 12] },
    ]);
    assert.match(sql, /1404/);
    assert.deepEqual(bind, [11, 12]);
  });
});
