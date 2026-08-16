import { staysApi } from '../api/client';

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.72;

export type HostPhoto = {
  url: string;
  name: string;
};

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

/** Compress → signed URL → upload → public file URL. */
export async function uploadHostPhoto(file: File): Promise<HostPhoto> {
  const dataUrl = await compressImage(file);
  const filename = file.name || 'photo.jpg';
  const signed = await staysApi.signMediaUpload({
    content_type: 'image/jpeg',
    filename,
  });
  const put = await staysApi.uploadSignedMedia(signed.data.upload_url, dataUrl);
  return {
    url: put.data.file_url || signed.data.file_url,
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
