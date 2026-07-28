import { useState } from 'react';
import { amenityLabel } from '../AmenityIcon';
import { useI18n } from '../../i18n/LocaleContext';

const SAFETY_KEYS = [
  'smoke_alarm',
  'carbon_monoxide_alarm',
  'fire_extinguisher',
  'first_aid_kit',
  'security_cameras',
];

type Props = {
  amenities: string[];
};

export function ListingSafety({ amenities }: Props) {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const set = new Set(amenities.map((a) => a.toLowerCase()));
  const items = SAFETY_KEYS.filter((k) => set.has(k));

  if (!items.length) return null;

  return (
    <section className="detail-section detail-section--last zw-detail-safety">
      <button
        type="button"
        className="zw-detail-safety__toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{m.detail.safetyTitle}</span>
        <span aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {open && (
        <ul className="zw-detail-safety__list">
          {items.map((key) => (
            <li key={key}>{amenityLabel(key)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
