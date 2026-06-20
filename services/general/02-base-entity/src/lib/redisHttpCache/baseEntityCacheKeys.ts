import { redisDelByPrefix, redisDelKeys } from './cache.js';

const HTTP_CACHE_VERSION = 'v1';

function personAddressesByNatRedisKey(natcode: string): string {
  const nat = String(natcode ?? '').replace(/\D/g, '');
  return `be:${HTTP_CACHE_VERSION}:person-addresses-by-nat:${nat}`;
}

export async function invalidatePersonAddressesByNatHttpCache(...nationalCodes: string[]): Promise<void> {
  const keys = nationalCodes
    .map((c) => String(c ?? '').replace(/\D/g, ''))
    .filter((nat) => nat.length >= 8)
    .map((nat) => personAddressesByNatRedisKey(nat));
  await redisDelKeys([...new Set(keys)]);
}

export async function invalidatePreregPersonHttpCaches(...nationalCodes: string[]): Promise<void> {
  await invalidatePersonAddressesByNatHttpCache(...nationalCodes);
}

export function organHierarchyRedisKey(query: {
  parentPath?: string;
  userPath?: string;
  userLevel?: string;
  vocationalOnly?: boolean;
}): string {
  const parentPath = String(query.parentPath ?? '').trim();
  const userPath = String(query.userPath ?? '').trim();
  const userLevel = String(query.userLevel ?? '').trim();
  const vocationalOnly = query.vocationalOnly ? 'voc' : 'all';
  const effectivePath =
    parentPath ||
    userPath ||
    (userLevel === 'hq' || userLevel === '0' ? 'IR2O2' : '');
  return `be:${HTTP_CACHE_VERSION}:org-hierarchy:${effectivePath}:${userLevel}:${vocationalOnly}`;
}
