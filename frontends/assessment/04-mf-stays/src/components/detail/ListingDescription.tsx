import { useState } from 'react';
import { useI18n } from '../../i18n/LocaleContext';
import { DetailModal } from './DetailModal';

type Props = {
  text: string;
};

export function ListingDescription({ text }: Props) {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const body = text?.trim() || '';
  const long = body.length > 220 || body.split('\n').length > 4;

  if (!body) return null;

  return (
    <section className="detail-section zw-detail-desc">
      <h2>{m.detail.about}</h2>
      <div className={`zw-detail-desc__wrap${long ? ' is-clamped' : ''}`}>
        <p className="detail-body zw-detail-desc__text">{body}</p>
        {long && <div className="zw-detail-desc__fade" aria-hidden />}
      </div>
      {long && (
        <button type="button" className="zw-detail-link-btn" onClick={() => setOpen(true)}>
          {m.detail.showMore}
        </button>
      )}
      <DetailModal open={open} title={m.detail.about} onClose={() => setOpen(false)}>
        <p className="detail-body zw-detail-desc__full">{body}</p>
      </DetailModal>
    </section>
  );
}
