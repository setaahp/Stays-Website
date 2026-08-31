import { useCallback, useRef, useState } from 'react';
import { staysApi } from '../../api/client';
import { DEFAULT_PHOTO, PHOTOS_MIN_COUNT } from '../constants';
import type { HostWizardForm } from '../types';
import { ListingPhoto } from '../../components/ListingPhoto';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.72;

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

/** Compress → signed URL → upload → public file URL (demo S3/Cloudinary). */
async function uploadCompressed(dataUrl: string, filename: string): Promise<string> {
  const signed = await staysApi.signMediaUpload({
    content_type: 'image/jpeg',
    filename,
  });
  const put = await staysApi.uploadSignedMedia(signed.data.upload_url, dataUrl);
  const fileUrl = put.data?.file_url;
  if (!put.ok || !fileUrl) {
    throw new Error('آپلود تصویر ممکن نشد.');
  }
  return fileUrl;
}

export function PhotosStep({ form, onChange, error }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const dragIndex = useRef<number | null>(null);

  const addPhotos = (urls: string[]) => {
    if (!urls.length) return;
    onChange({ photos: [...form.photos, ...urls] });
  };

  const readFiles = useCallback(
    async (files: FileList | File[]) => {
      setFileError(null);
      setBusy(true);
      try {
        const urls: string[] = [];
        const list = Array.from(files);
        let i = 0;
        for (const file of list) {
          i += 1;
          if (!file.type.startsWith('image/')) {
            setFileError('فقط فایل تصویری پشتیبانی می‌شود.');
            continue;
          }
          try {
            setStatus(`فشرده‌سازی ${i.toLocaleString('fa-IR')} از ${list.length.toLocaleString('fa-IR')}…`);
            const dataUrl = await compressImage(file);
            setStatus(`آپلود ${i.toLocaleString('fa-IR')} از ${list.length.toLocaleString('fa-IR')}…`);
            urls.push(await uploadCompressed(dataUrl, file.name || `photo-${i}.jpg`));
          } catch (e) {
            setFileError(e instanceof Error ? e.message : 'آپلود تصویر ممکن نشد.');
          }
        }
        if (urls.length) addPhotos(urls);
      } finally {
        setBusy(false);
        setStatus(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form.photos],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) void readFiles(e.dataTransfer.files);
  };

  const removeAt = (index: number) => {
    onChange({ photos: form.photos.filter((_, i) => i !== index) });
  };

  const reorder = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return;
    const next = [...form.photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange({ photos: next });
  };

  const remaining = Math.max(0, PHOTOS_MIN_COUNT - form.photos.length);

  return (
    <div className="host-wizard-stack">
      <div
        className={`host-wizard-dropzone${dragOver ? ' is-dragover' : ''}${busy ? ' is-busy' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => !busy && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          disabled={busy}
          onChange={(e) => e.target.files && void readFiles(e.target.files)}
        />
        <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden className="host-wizard-dropzone__icon">
          <path d="M24 8v24M12 20l12-12 12 12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M8 36h32" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <strong>{busy ? status || 'در حال آپلود…' : 'عکس‌ها را اینجا بکش و رها کن'}</strong>
        <span className="muted">فشرده‌سازی در مرورگر · آپلود با لینک امضاشده (دمو)</span>
      </div>

      <div className="host-wizard-url-row">
        <input
          className="input"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="یا لینک تصویر را بچسبان"
          disabled={busy}
        />
        <button
          type="button"
          className="btn btn-outline"
          disabled={busy}
          onClick={() => {
            addPhotos([urlInput || DEFAULT_PHOTO]);
            setUrlInput('');
          }}
        >
          افزودن لینک
        </button>
      </div>

      {(fileError || error) && <p className="error host-wizard-field-error">{fileError || error}</p>}

      {form.photos.length > 0 && (
        <div className="host-wizard-photo-grid">
          {form.photos.map((url, i) => (
            <figure
              key={`${url.slice(0, 48)}-${i}`}
              className="host-wizard-photo-thumb"
              draggable
              onDragStart={() => {
                dragIndex.current = i;
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex.current != null) reorder(dragIndex.current, i);
                dragIndex.current = null;
              }}
            >
              <ListingPhoto src={url} alt={`عکس ${i + 1}`} />
              <button
                type="button"
                className="host-wizard-photo-thumb__remove"
                onClick={() => removeAt(i)}
                aria-label="حذف"
              >
                ×
              </button>
              {i === 0 && <span className="host-wizard-photo-thumb__cover">جلد</span>}
            </figure>
          ))}
        </div>
      )}

      <p className="muted">
        {form.photos.length.toLocaleString('fa-IR')} عکس ·{' '}
        {remaining > 0
          ? `${remaining.toLocaleString('fa-IR')} عکس دیگر تا حداقل لازم`
          : 'حداقل تعداد عکس تکمیل شد'}
        {' · '}اولین عکس = جلد · برای تغییر ترتیب بکش و رها کن
      </p>
    </div>
  );
}
