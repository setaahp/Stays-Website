import { useEffect, useState, type ReactNode } from 'react';
import { DetailModal } from './detail/DetailModal';
import { useI18n } from '../i18n/LocaleContext';

export type FieldSpec = {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'tel';
  dir?: 'ltr' | 'rtl';
  placeholder?: string;
};

type Props = {
  open: boolean;
  title: string;
  onClose: () => void;
  hint?: string;
  fields?: FieldSpec[];
  initialValues: Record<string, string>;
  onSave?: (values: Record<string, string>) => void | Promise<void>;
  saveLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  error?: string | null;
  hideSave?: boolean;
  /** Show Cancel next to Save (Airbnb field-edit pattern). */
  showCancel?: boolean;
  children?: ReactNode;
};

export function FieldEditModal({
  open,
  title,
  onClose,
  hint,
  fields = [],
  initialValues,
  onSave,
  saveLabel,
  cancelLabel,
  busy,
  error,
  hideSave,
  showCancel,
  children,
}: Props) {
  const { m } = useI18n();
  const [values, setValues] = useState(initialValues);

  useEffect(() => {
    if (open) setValues(initialValues);
  }, [open, initialValues]);

  const setField = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <DetailModal open={open} title={title} onClose={onClose}>
      {hint ? <p className="muted">{hint}</p> : null}
      {fields.map((field) => (
        <label key={field.key} className="field">
          {field.label ? <span className="zw-field-edit__label">{field.label}</span> : null}
          {field.type === 'textarea' ? (
            <textarea
              className="input"
              rows={3}
              value={values[field.key] ?? ''}
              onChange={(e) => setField(field.key, e.target.value)}
              dir={field.dir}
              placeholder={field.placeholder ?? (field.label || undefined)}
              aria-label={field.label || field.placeholder || title}
            />
          ) : (
            <input
              className="input"
              type={field.type === 'tel' ? 'tel' : 'text'}
              value={values[field.key] ?? ''}
              onChange={(e) => setField(field.key, e.target.value)}
              dir={field.dir}
              placeholder={field.placeholder ?? (field.label || undefined)}
              aria-label={field.label || field.placeholder || title}
            />
          )}
        </label>
      ))}
      {children}
      {(!hideSave && onSave) || showCancel ? (
        <div className="zw-field-edit__actions">
          {showCancel ? (
            <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>
              {cancelLabel ?? m.wishlist.cancel}
            </button>
          ) : null}
          {!hideSave && onSave ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void onSave(values)}
            >
              {saveLabel ?? m.settings.save}
            </button>
          ) : null}
        </div>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
    </DetailModal>
  );
}
