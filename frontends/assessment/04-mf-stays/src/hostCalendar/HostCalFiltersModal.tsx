import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Listing } from '../api/client';
import { ListingPhoto } from '../components/ListingPhoto';
import { IconSearch, IconX } from '../design-system/icons';
import {
  DEFAULT_AVAIL_FILTERS,
  type AvailabilityFilterKey,
} from './agendaUtils';

export type HostCalFiltersValue = {
  listingIds: number[];
  availability: Record<AvailabilityFilterKey, boolean>;
};

type Props = {
  open: boolean;
  onClose: () => void;
  listings: Listing[];
  value: HostCalFiltersValue;
  onSave: (next: HostCalFiltersValue) => void;
  locale: string;
};

const AVAIL_LABELS: Record<AvailabilityFilterKey, { fa: string; en: string }> = {
  available: { fa: 'آزاد', en: 'Available' },
  partial: { fa: 'رزرو جزئی', en: 'Partially booked' },
  booked: { fa: 'رزرو شده', en: 'Booked' },
  private: { fa: 'فقط گروه خصوصی', en: 'Private groups only' },
};

export function HostCalFiltersModal({ open, onClose, listings, value, onSave, locale }: Props) {
  const [draft, setDraft] = useState<HostCalFiltersValue>(value);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(value);
      setQuery('');
    }
  }, [open, value]);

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

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(value), [draft, value]);

  const filteredListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return listings;
    return listings.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        (l.city || '').toLowerCase().includes(q) ||
        (l.country || '').toLowerCase().includes(q),
    );
  }, [listings, query]);

  if (!open) return null;

  const t = (fa: string, en: string) => (locale === 'fa' ? fa : en);

  const toggleListing = (id: number) => {
    setDraft((prev) => {
      const has = prev.listingIds.includes(id);
      return {
        ...prev,
        listingIds: has ? prev.listingIds.filter((x) => x !== id) : [...prev.listingIds, id],
      };
    });
  };

  const clearAll = () => {
    setDraft({
      listingIds: listings.map((l) => l.id),
      availability: { ...DEFAULT_AVAIL_FILTERS },
    });
  };

  return createPortal(
    <div className="hac-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="hac-modal hac-filters"
        role="dialog"
        aria-modal="true"
        aria-label={t('فیلترها', 'Filters')}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="hac-modal__head">
          <h2>{t('فیلترها', 'Filters')}</h2>
          <button type="button" className="hac-icon-btn" aria-label={t('بستن', 'Close')} onClick={onClose}>
            <IconX size={18} />
          </button>
        </header>

        <div className="hac-modal__body">
          <section className="hac-filters__section">
            <h3>{t('آگهی‌ها', 'Listings')}</h3>
            <label className="hac-filters__search">
              <IconSearch size={16} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('جستجوی آگهی…', 'Search listings…')}
              />
            </label>
            <ul className="hac-filters__listings">
              {filteredListings.length === 0 ? (
                <li className="hac-filters__empty muted">
                  {t('آگهی‌ای پیدا نشد', 'No listings found')}
                </li>
              ) : (
                filteredListings.map((l) => {
                  const checked = draft.listingIds.includes(l.id);
                  return (
                    <li key={l.id}>
                      <label className="hac-check-row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleListing(l.id)}
                        />
                        <span className="hac-check-row__thumb" aria-hidden>
                          {l.photos?.[0] ? <ListingPhoto src={l.photos[0]} alt="" /> : null}
                        </span>
                        <span className="hac-check-row__text">
                          <strong>{l.title}</strong>
                          <span className="muted">{[l.city, l.country].filter(Boolean).join(' · ')}</span>
                        </span>
                      </label>
                    </li>
                  );
                })
              )}
            </ul>
          </section>

          <section className="hac-filters__section">
            <h3>{t('وضعیت ظرفیت', 'Availability')}</h3>
            <ul className="hac-filters__avail">
              {(Object.keys(AVAIL_LABELS) as AvailabilityFilterKey[]).map((key) => (
                <li key={key}>
                  <label className="hac-check-row">
                    <input
                      type="checkbox"
                      checked={draft.availability[key]}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          availability: { ...prev.availability, [key]: !prev.availability[key] },
                        }))
                      }
                    />
                    <span>{locale === 'fa' ? AVAIL_LABELS[key].fa : AVAIL_LABELS[key].en}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="hac-modal__foot">
          <button type="button" className="hac-btn hac-btn--ghost" onClick={clearAll}>
            {t('پاک کردن همه', 'Clear all')}
          </button>
          <button
            type="button"
            className="hac-btn hac-btn--primary"
            disabled={!dirty}
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            {t('ذخیره', 'Save')}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
