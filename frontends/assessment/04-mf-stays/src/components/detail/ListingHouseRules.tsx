import { useState } from 'react';
import type { Listing } from '../../api/client';
import { useI18n } from '../../i18n/LocaleContext';
import { DetailModal } from './DetailModal';

type Props = {
  listing: Listing;
};

export function ListingHouseRules({ listing }: Props) {
  const { m, t } = useI18n();
  const [open, setOpen] = useState(false);
  const amenities = new Set(listing.amenities.map((a) => a.toLowerCase()));
  const allowsPets = amenities.has('pets_allowed');

  const rules = [
    t(m.detail.checkInAfter, {
      time: listing.check_in_time?.slice(0, 5) || '15:00',
    }),
    t(m.detail.checkOutBefore, {
      time: listing.check_out_time?.slice(0, 5) || '11:00',
    }),
    t(m.detail.maxGuestsRule, { count: listing.max_guests }),
    m.detail.noSmoking,
    allowsPets ? m.detail.petsAllowed : m.detail.noPets,
    m.detail.noParties,
    m.detail.quietHours,
    m.detail.respectNeighbors,
  ];

  const preview = rules.slice(0, 5);

  return (
    <section className="detail-section">
      <h2>{m.detail.houseRules}</h2>
      <ul className="zw-detail-rules">
        {preview.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <button type="button" className="zw-detail-link-btn" onClick={() => setOpen(true)}>
        {m.detail.showMore}
      </button>

      <DetailModal open={open} title={m.detail.houseRules} onClose={() => setOpen(false)}>
        <ul className="zw-detail-rules zw-detail-rules--full">
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </DetailModal>
    </section>
  );
}
