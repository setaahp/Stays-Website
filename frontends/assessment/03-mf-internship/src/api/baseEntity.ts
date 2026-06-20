import { BASE_ENTITY_API_BASE } from './config';
import { orgPathTier, splitOrgPath } from '../roles';

export interface OrganLabels {
  school: string;
  region: string;
  province: string;
}

function normalizePathKey(path: string): string {
  return String(path || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

function lookupOrganName(names: Record<string, string>, path: string | null | undefined): string {
  if (!path) return '';
  const key = normalizePathKey(path);
  if (names[key]) return names[key]!;
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(names)) {
    if (normalizePathKey(k).toLowerCase() === lower) return v;
  }
  return '';
}

const ORGAN_NAME_TTL_MS = 120_000;
const organNameByPathCache = new Map<string, { at: number; name: string }>();
const organChunkInflight = new Map<string, Promise<Record<string, string>>>();
const organBatchWaiters: Array<{
  paths: string[];
  resolve: (value: Record<string, string>) => void;
}> = [];
let organBatchScheduled = false;

function readCachedOrganName(path: string): string | null {
  const row = organNameByPathCache.get(path);
  if (!row || Date.now() - row.at > ORGAN_NAME_TTL_MS) return null;
  return row.name;
}

function writeOrganNamesToCache(names: Record<string, string>): void {
  const at = Date.now();
  for (const [path, name] of Object.entries(names)) {
    const key = normalizePathKey(path);
    if (!key) continue;
    organNameByPathCache.set(key, { at, name: String(name || '') });
  }
}

async function fetchOrganNamesChunk(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};

  const chunkKey = uniq.slice().sort().join('|');
  const inflight = organChunkInflight.get(chunkKey);
  if (inflight) return inflight;

  const promise = (async () => {
    const out: Record<string, string> = {};
    const qs = uniq.map((p) => encodeURIComponent(p)).join(',');
    try {
      const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/by-paths?paths=${qs}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: Record<string, string> } | null;
      if (res.ok && json?.ok && json.data && typeof json.data === 'object') {
        Object.assign(out, json.data);
        writeOrganNamesToCache(out);
      }
    } catch {
      /* optional — UI falls back to empty labels */
    } finally {
      organChunkInflight.delete(chunkKey);
    }
    return out;
  })();

  organChunkInflight.set(chunkKey, promise);
  return promise;
}

function flushOrganBatchWaiters(): void {
  organBatchScheduled = false;
  const waiters = organBatchWaiters.splice(0);
  if (waiters.length === 0) return;

  const unionPaths = [
    ...new Set(waiters.flatMap((w) => w.paths.map((p) => normalizePathKey(p))).filter(Boolean)),
  ];

  void (async () => {
    const fetchedByPath: Record<string, string> = {};
    const chunkSize = 64;
    for (let i = 0; i < unionPaths.length; i += chunkSize) {
      const chunk = unionPaths.slice(i, i + chunkSize);
      const fetched = await fetchOrganNamesChunk(chunk);
      for (const path of chunk) {
        const name = lookupOrganName(fetched, path);
        if (name) fetchedByPath[path] = name;
      }
    }

    for (const waiter of waiters) {
      const subset: Record<string, string> = {};
      for (const path of waiter.paths) {
        const key = normalizePathKey(path);
        const cached = readCachedOrganName(key);
        if (cached != null) subset[key] = cached;
        else if (fetchedByPath[key]) subset[key] = fetchedByPath[key];
      }
      waiter.resolve(subset);
    }
  })();
}

function scheduleOrganNamesFetch(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return Promise.resolve({});

  return new Promise((resolve) => {
    organBatchWaiters.push({ paths: uniq, resolve });
    if (!organBatchScheduled) {
      organBatchScheduled = true;
      queueMicrotask(flushOrganBatchWaiters);
    }
  });
}

/** نام سازمان‌ها به ازای مسیر — همان الگوی pre-register / exam-centers */
export async function getOrganNamesByPaths(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};

  const out: Record<string, string> = {};
  const missing: string[] = [];

  for (const path of uniq) {
    const cached = readCachedOrganName(path);
    if (cached != null) out[path] = cached;
    else missing.push(path);
  }

  if (missing.length === 0) return out;

  const fetched = await scheduleOrganNamesFetch(missing);
  return { ...out, ...fetched };
}

/** برچسب مدرسه/منطقه/استان از مسیر IAM فعال */
export async function resolveOrganLabels(orgPath: string | null | undefined): Promise<OrganLabels> {
  const parts = splitOrgPath(orgPath);
  const anchor = parts.path || (orgPath ? normalizePathKey(orgPath) : null);
  const pathsToFetch = [parts.path, parts.provincePath, parts.regionPath, anchor]
    .filter(Boolean)
    .map((p) => normalizePathKey(p!));
  const names = await getOrganNamesByPaths(pathsToFetch);
  const tier = orgPathTier(anchor || orgPath || '');

  if (tier === 'school') {
    return {
      school: lookupOrganName(names, parts.path || anchor),
      region: lookupOrganName(names, parts.regionPath),
      province: lookupOrganName(names, parts.provincePath),
    };
  }
  if (tier === 'region') {
    return {
      school: '',
      region: lookupOrganName(names, parts.path || anchor),
      province: lookupOrganName(names, parts.provincePath),
    };
  }
  if (tier === 'province') {
    return {
      school: '',
      region: '',
      province: lookupOrganName(names, parts.path || anchor),
    };
  }
  return { school: '', region: '', province: '' };
}

/** سلسله‌مراتب سازمان — با vocational_only=1 فقط هنرستان (stagetype ۱۲/۱۵) */
export async function getOrganHierarchy(
  parentPath: string,
  options?: { vocationalOnly?: boolean },
): Promise<{ type?: string; items?: Array<{ path?: string; name?: string }> } | null> {
  const path = normalizePathKey(parentPath);
  if (!path) return null;
  const qs = new URLSearchParams({ parentPath: path });
  if (options?.vocationalOnly) qs.set('vocational_only', '1');
  try {
    const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/hierarchy?${qs}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: { type?: string; items?: Array<{ path?: string; name?: string }> };
    } | null;
    if (!res.ok || !json?.ok || !json.data) return null;
    return json.data;
  } catch {
    return null;
  }
}

/** آیا مسیر، هنرستان فنی‌حرفه‌ای/کاردانش است (sida2.stagetype_id ∈ {12,15}) */
export async function checkVocationalSchoolPaths(
  paths: string[],
): Promise<Record<string, boolean>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};
  const qs = uniq.map((p) => encodeURIComponent(p)).join(',');
  try {
    const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/vocational-check?paths=${qs}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: Record<string, boolean>;
    } | null;
    if (!res.ok || !json?.ok || !json.data) return {};
    return json.data;
  } catch {
    return {};
  }
}

/** نام نمایشی شخص از persons_ucid — وقتی displayName در SSO خالی است */
export async function getPersonDisplayName(personRandId: string): Promise<string | null> {
  const id = String(personRandId || '').trim();
  if (!id) return null;
  try {
    const res = await fetch(
      `${BASE_ENTITY_API_BASE}/persons/display-names?ids=${encodeURIComponent(id)}`,
      { credentials: 'include', cache: 'no-store' },
    );
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: Array<{ displayName?: string }>;
    } | null;
    if (!res.ok || !json?.ok || !Array.isArray(json.data)) return null;
    const name = String(json.data[0]?.displayName || '').trim();
    return name || null;
  } catch {
    return null;
  }
}
