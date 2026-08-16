import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Listing } from '../api/client';
import { IconX } from '../design-system/icons';
import { addDaysIso, eachDayInclusiveIso, todayLocalIso } from '../utils/dates';

type Mode = 'availability' | 'block';

type Props = {
  open: boolean;
  mode: Mode;
  onClose: () => void;
  listings: Listing[];
  defaultListingIds: number[];
  busy: boolean;
  onSubmit: (payload: { listingIds: number[]; from: string; to: string }) => void;
  locale: string;
};

export function HostCalActionModal({
  open,
  mode,
  onClose,
  listings,
  defaultListingIds,
  busy,
  onSubmit,
  locale,
}: Props) {
  const today = todayLocalIso();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDaysIso(today, 0));
  const [listingIds, setListingIds] = useState<number[]>(defaultListingIds);

  useEffect(() => {
    if (!open) return;
    setFrom(today);
    setTo(today);
    setListingIds(defaultListingIds.length ? defaultListingIds : listings.map((l) => l.id));
  }, [open, defaultListingIds, listings, today]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const nights = useMemo(() => {
    if (!from || !to || from > to) return [];
    return eachDayInclusiveIso(from, to);
  }, [from, to]);

  if (!open) return null;

  const t = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const title =
    mode === 'block'
      ? t('مسدود کردن زمان', 'Block time')
      : t('افزودن ظرفیت', 'Add availability');

  const canSubmit = listingIds.length > 0 && nights.length > 0 && !busy;

  return createPortal(
    <div className="hac-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="hac-modal hac-action"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="hac-modal__head">
          <h2>{title}</h2>
          <button type="button" className="hac-icon-btn" aria-label={t('بستن', 'Close')} onClick={onClose}>
            <IconX size={18} />
          </button>
        </header>

        <div className="hac-modal__body">
          <p className="hac-action__hint muted">
            {mode === 'block'
              ? t(
                  'این تاریخ‌ها برای آگهی‌های انتخاب‌شده مسدود می‌شوند و مهمان نمی‌تواند رزرو کند.',
                  'Selected dates will be blocked so guests cannot book.',
                )
              : t(
                  'مسدودیت این تاریخ‌ها برداشته می‌شود تا دوباره قابل رزرو باشند.',
                  'Blocked dates in this range will be opened for booking again.',
                )}
          </p>

          <div className="hac-action__dates">
            <label>
              <span>{t('از تاریخ', 'From')}</span>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label>
              <span>{t('تا تاریخ', 'To')}</span>
              <input
                type="date"
                value={to}
                min={from}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </div>

          <fieldset className="hac-action__listings">
            <legend>{t('آگهی‌ها', 'Listings')}</legend>
            {listings.map((l) => {
              const checked = listingIds.includes(l.id);
              return (
                <label key={l.id} className="hac-check-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setListingIds((prev) =>
                        checked ? prev.filter((id) => id !== l.id) : [...prev, l.id],
                      )
                    }
                  />
                  <span>{l.title}</span>
                </label>
              );
            })}
          </fieldset>
        </div>

        <footer className="hac-modal__foot">
          <button type="button" className="hac-btn hac-btn--ghost" onClick={onClose} disabled={busy}>
            {t('انصراف', 'Cancel')}
          </button>
          <button
            type="button"
            className="hac-btn hac-btn--primary"
            disabled={!canSubmit}
            onClick={() => onSubmit({ listingIds, from, to })}
          >
            {busy ? t('در حال ذخیره…', 'Saving…') : t('ذخیره', 'Save')}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
