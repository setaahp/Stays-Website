import type { Listing } from '../api/client';
import { ListingCard } from './ListingCard';

type Props = {
  title: string;
  subtitle?: string;
  listings: Listing[];
  onToggleWishlist?: (id: number, wishlisted: boolean) => void;
};

export function ListingRow({ title, subtitle, listings, onToggleWishlist }: Props) {
  if (!listings.length) return null;

  return (
    <section className="listing-row">
      <div className="listing-row__head">
        <h2 className="listing-row__title">{title}</h2>
        {subtitle && <p className="listing-row__subtitle muted">{subtitle}</p>}
      </div>
      <div className="listing-row__track" role="list">
        {listings.map((l) => (
          <ListingCard
            key={l.id}
            listing={l}
            compact
            onToggleWishlist={onToggleWishlist}
          />
        ))}
      </div>
    </section>
  );
}
