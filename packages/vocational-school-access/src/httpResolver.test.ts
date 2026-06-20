import test from 'node:test';
import assert from 'node:assert/strict';
import { createHttpVocationalPathResolver } from './httpResolver.js';

test('createHttpVocationalPathResolver uses internal lookup when secret is set', async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return {
      ok: true,
      json: async () => ({
        ok: true,
        data: { IR2O2O8O9Oa: true, IR2O2O8O9Ob: false },
      }),
    } as Response;
  }) as typeof fetch;

  const resolver = createHttpVocationalPathResolver({
    baseEntityBaseUrl: 'http://be:4001',
    internalSecret: 'test-secret',
    fetchFn,
    chunkSize: 10,
  });

  const result = await resolver(['IR2O2O8O9Oa', 'IR2O2O8O9Ob']);
  assert.equal(result.size, 1);
  assert.ok(result.has('IR2O2O8O9Oa'));
  assert.equal(calls.length, 1);
  assert.match(calls[0]!.url, /\/internal\/lookup\/vocational-check$/);
  assert.equal((calls[0]!.init?.headers as Record<string, string>)['X-Internal-Secret'], 'test-secret');
});
