import { hasAuthSession, staysApi } from '../api/client';
import type { WizardFlow } from '../components/becomeHost/wizardDraft';

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.72;

export type HostPhoto = {
  url: string;
  name: string;
};

const WIZARD_PHOTO_KEY: Record<WizardFlow, string> = {
  stay: 'bh_photos',
  service: 'svc_photos',
  experience: 'exp_photos',
};

const WIZARD_PHOTO_COUNT_KEY: Record<WizardFlow, string> = {
  stay: 'bh_photos_count',
  service: 'svc_photos_count',
  experience: 'exp_photos_count',
};

function readStoredPhotos(key: string): HostPhoto[] {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HostPhoto[];
    return Array.isArray(parsed) ? parsed.filter((p) => Boolean(p?.url)) : [];
  } catch {
    return [];
  }
}

/** Read uploaded photo URLs persisted for a page-wizard flow. */
export function getWizardPhotos(flow: WizardFlow): HostPhoto[] {
  return readStoredPhotos(WIZARD_PHOTO_KEY[flow]);
}

/** Append uploaded URLs to sessionStorage (pages wire uploadWizardPhotos in a later pass). */
export function appendWizardPhotos(flow: WizardFlow, photos: HostPhoto[]): void {
  if (!photos.length) return;
  const key = WIZARD_PHOTO_KEY[flow];
  const merged = [...getWizardPhotos(flow), ...photos];
  sessionStorage.setItem(key, JSON.stringify(merged));
  sessionStorage.setItem(WIZARD_PHOTO_COUNT_KEY[flow], String(merged.length));
}

async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

export const WIZARD_UPLOAD_LOGIN_MESSAGE =
  'برای آپلود عکس باید وارد حساب کاربری شوید. از منوی بالا وارد شوید و دوباره تلاش کنید.';

/** Compress → POST /media/sign → upload → public file URL. */
export async function uploadHostPhoto(file: File): Promise<HostPhoto> {
  if (!hasAuthSession()) {
    throw new Error(WIZARD_UPLOAD_LOGIN_MESSAGE);
  }
  const dataUrl = await compressImage(file);
  const filename = file.name || 'photo.jpg';
  const signed = await staysApi.signMediaUpload({
    content_type: 'image/jpeg',
    filename,
  });
  const put = await staysApi.uploadSignedMedia(signed.data.upload_url, dataUrl);
  const fileUrl = put.data?.file_url;
  if (!put.ok || !fileUrl) {
    throw new Error('آپلود تصویر ممکن نشد.');
  }
  return {
    url: fileUrl,
    name: filename,
  };
}

export async function uploadHostPhotos(
  files: FileList | File[],
  remainingSlots: number,
  onProgress?: (status: string) => void,
): Promise<{ photos: HostPhoto[]; error: string | null }> {
  const list = Array.from(files)
    .filter((f) => f.type.startsWith('image/'))
    .slice(0, Math.max(0, remainingSlots));
  const photos: HostPhoto[] = [];
  let error: string | null = null;

  for (let i = 0; i < list.length; i += 1) {
    const file = list[i]!;
    try {
      onProgress?.(
        `آپلود ${(i + 1).toLocaleString('fa-IR')} از ${list.length.toLocaleString('fa-IR')}…`,
      );
      photos.push(await uploadHostPhoto(file));
    } catch (e) {
      error = e instanceof Error ? e.message : 'آپلود تصویر ممکن نشد.';
    }
  }

  return { photos, error };
}

/** Upload files via media/sign and persist URLs on the wizard session for draft/publish sync. */
export async function uploadWizardPhotos(
  flow: WizardFlow,
  files: FileList | File[],
  remainingSlots: number,
  onProgress?: (status: string) => void,
): Promise<{ photos: HostPhoto[]; error: string | null }> {
  const result = await uploadHostPhotos(files, remainingSlots, onProgress);
  if (result.photos.length) {
    appendWizardPhotos(flow, result.photos);
  }
  return result;
}
