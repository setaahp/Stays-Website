import { useCallback, useRef, useState } from 'react';
import { DEFAULT_PHOTO } from '../constants';
import type { HostWizardForm } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
};

const MAX_FILE_BYTES = 800_000;

export function PhotosStep({ form, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);

  const addPhoto = (url: string) => {
    if (!url.trim()) return;
    onChange({ photos: [...form.photos, url.trim()] });
  };

  const readFiles = useCallback(
    (files: FileList | File[]) => {
      setFileError(null);
      Array.from(files).forEach((file) => {
        if (!file.type.startsWith('image/')) {
          setFileError('فقط فایل تصویری پشتیبانی می‌شود.');
          return;
        }
        if (file.size > MAX_FILE_BYTES) {
          setFileError('حجم تصویر زیاد است (حداکثر ۸۰۰ کیلوبایت). به‌جای آن لینک بگذار.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            onChange({ photos: [...form.photos, reader.result] });
          }
        };
        reader.readAsDataURL(file);
      });
    },
    [form.photos, onChange],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) readFiles(e.dataTransfer.files);
  };

  const removeAt = (index: number) => {
    onChange({ photos: form.photos.filter((_, i) => i !== index) });
  };

  return (
    <div className="host-wizard-stack">
      <div
        className={`host-wizard-dropzone${dragOver ? ' is-dragover' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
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
          onChange={(e) => e.target.files && readFiles(e.target.files)}
        />
        <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden className="host-wizard-dropzone__icon">
          <path d="M24 8v24M12 20l12-12 12 12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M8 36h32" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <strong>عکس‌ها را اینجا بکش و رها کن</strong>
        <span className="muted">یا کلیک کن · JPG، PNG تا ۸۰۰ کیلوبایت</span>
      </div>

      <div className="host-wizard-url-row">
        <input
          className="input"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="یا لینک تصویر را بچسبان"
        />
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            addPhoto(urlInput || DEFAULT_PHOTO);
            setUrlInput('');
          }}
        >
          افزودن لینک
        </button>
      </div>

      {fileError && <p className="error">{fileError}</p>}

      {form.photos.length > 0 && (
        <div className="host-wizard-photo-grid">
          {form.photos.map((url, i) => (
            <figure key={`${url.slice(0, 32)}-${i}`} className="host-wizard-photo-thumb">
              <img src={url} alt={`عکس ${i + 1}`} />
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

      <p className="muted">{form.photos.length.toLocaleString('fa-IR')} عکس اضافه شد</p>
    </div>
  );
}
