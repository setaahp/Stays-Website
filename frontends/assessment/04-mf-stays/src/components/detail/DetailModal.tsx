import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../i18n/LocaleContext';

type Props = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
};

/**
 * App-standard modal (Option B): fixed full-viewport dimmed overlay + centered panel.
 * Portaled to document.body so sticky/backdrop-filter ancestors (e.g. header) cannot
 * trap `position: fixed` and shrink the overlay to a top strip.
 */
export function DetailModal({ open, title, onClose, children, className }: Props) {
  const { m } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="ds-overlay zw-detail-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className={`ds-modal zw-detail-modal${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="zw-detail-modal__head">
          <h2 className="zw-detail-modal__title">{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm zw-detail-modal__close" onClick={onClose}>
            {m.detail.closeModal}
          </button>
        </header>
        <div className="zw-detail-modal__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
