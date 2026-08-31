/**
 * Local media store for the assessment stand-in (not S3).
 *
 * Path: `services/assessment/04-stays/uploads`
 * Resolved from this file as `../../uploads` — a real directory on disk next to
 * the service, not temp/ephemeral. It survives API restarts and tsx watch.
 * It does NOT survive deleting the folder, wiping the machine, or a fresh clone
 * (the directory is gitignored). Back up this folder if uploads must persist
 * across machines.
 */
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  statSync,
  writeSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pool } from 'pg';

const SERVICE_ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const MEDIA_UPLOAD_DIR = join(SERVICE_ROOT, 'uploads');
export const MEDIA_FILE_URL_PREFIX = '/api/v1/stays/media/files/';

const KEY_RE = /^[a-zA-Z0-9._-]+$/;

export function ensureMediaUploadDir(): string {
  mkdirSync(MEDIA_UPLOAD_DIR, { recursive: true });
  return MEDIA_UPLOAD_DIR;
}

export function mediaKeyFromFileUrl(url: string): string | null {
  const raw = url.trim();
  if (!raw.startsWith(MEDIA_FILE_URL_PREFIX)) return null;
  const key = raw.slice(MEDIA_FILE_URL_PREFIX.length).split(/[?#]/)[0] ?? '';
  if (!key || !KEY_RE.test(key)) return null;
  return key;
}

export function mediaFilePath(key: string): string {
  return join(MEDIA_UPLOAD_DIR, key);
}

/** Write bytes, fsync, then verify size — never report success before the file is durable. */
export function persistMediaFile(key: string, buffer: Buffer): string {
  if (!KEY_RE.test(key)) throw new Error('Invalid media key');
  ensureMediaUploadDir();
  const dest = mediaFilePath(key);
  const fd = openSync(dest, 'w');
  try {
    writeSync(fd, buffer);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  if (!existsSync(dest)) {
    throw new Error('Media write verification failed (missing file)');
  }
  const st = statSync(dest);
  if (!st.isFile() || st.size !== buffer.length) {
    throw new Error('Media write verification failed (size mismatch)');
  }
  return dest;
}

export type OrphanMediaRow = {
  listing_id: number;
  listing_status: string;
  title: string;
  file_url: string;
  key: string;
};

export type MediaStoreReport = {
  dir: string;
  dirExists: boolean;
  filesOnDisk: number;
  dbMediaRefs: number;
  orphans: OrphanMediaRow[];
};

function countFilesOnDisk(dirExists: boolean): number {
  if (!dirExists) return 0;
  try {
    return readdirSync(MEDIA_UPLOAD_DIR).filter((name) => {
      if (name === '.gitkeep') return false;
      try {
        return statSync(join(MEDIA_UPLOAD_DIR, name)).isFile();
      } catch {
        return false;
      }
    }).length;
  } catch {
    return 0;
  }
}

function collectMediaUrls(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    if (mediaKeyFromFileUrl(value)) out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectMediaUrls(item, out);
    return;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value as Record<string, unknown>)) {
      collectMediaUrls(item, out);
    }
  }
}

export async function collectOrphanMedia(pool: Pool): Promise<MediaStoreReport> {
  const dirExists = existsSync(MEDIA_UPLOAD_DIR);
  const filesOnDisk = countFilesOnDisk(dirExists);

  const rows = await pool.query<{
    id: number;
    listing_status: string;
    title: string;
    photos: unknown;
    offering_profile: unknown;
  }>(
    `SELECT id, COALESCE(listing_status, '') AS listing_status, COALESCE(title, '') AS title,
            photos, offering_profile
     FROM stays.listings`,
  );

  const orphans: OrphanMediaRow[] = [];
  const seen = new Set<string>();
  for (const row of rows.rows) {
    const urls: string[] = [];
    collectMediaUrls(row.photos, urls);
    collectMediaUrls(row.offering_profile, urls);
    const unique = [...new Set(urls)];
    for (const item of unique) {
      const key = mediaKeyFromFileUrl(item);
      if (!key) continue;
      seen.add(item);
      const onDisk = dirExists && existsSync(mediaFilePath(key));
      if (!onDisk) {
        orphans.push({
          listing_id: row.id,
          listing_status: row.listing_status,
          title: row.title,
          file_url: item,
          key,
        });
      }
    }
  }

  return {
    dir: MEDIA_UPLOAD_DIR,
    dirExists,
    filesOnDisk,
    dbMediaRefs: seen.size,
    orphans,
  };
}

/** Boot-time mismatch warning — does not mutate listings or files. */
export async function warnIfMediaStoreMismatched(pool: Pool): Promise<void> {
  try {
    const report = await collectOrphanMedia(pool);
    console.log(`[stays] media store: ${report.dir}`);
    if (!report.dirExists) {
      console.warn(
        `[stays] WARNING: uploads directory does not exist (${report.dir}). ` +
          `It is a persistent on-disk folder (not temp) but gitignored — create it or restore a backup.`,
      );
    }
    if (report.dbMediaRefs > 0 && report.filesOnDisk === 0) {
      console.warn(
        `[stays] WARNING: ${report.dbMediaRefs} listing photo URL(s) point at /media/files/ ` +
          `but uploads/ has ${report.filesOnDisk} file(s). DB records and disk are out of sync.`,
      );
    }
    if (report.orphans.length > 0) {
      const listingIds = [...new Set(report.orphans.map((o) => o.listing_id))];
      console.warn(
        `[stays] WARNING: ${report.orphans.length} orphaned media URL(s) across listing(s) ` +
          `${listingIds.join(', ')}. Run: npm run media:orphans`,
      );
    }
  } catch (err) {
    console.warn('[stays] media store check failed:', err);
  }
}
