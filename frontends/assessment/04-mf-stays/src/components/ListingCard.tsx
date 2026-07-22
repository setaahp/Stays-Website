import { Link } from 'react-router-dom';
import type { Listing } from '../api/client';
import { fa } from '../i18n/fa';

type Props = {
  listing: Listing;
  compact?: boolean;
  onToggleWishlist?: (id: number, wishlisted: boolean) => void;
};

function priceLabel(listing: Listing): { amount: number; unit: string } {
  const offering = listing.offering_type ?? 'home';
  if (offering === 'experience') {
    return { amount: listing.price_per_night, unit: fa.card.person };
  }
  if (offering === 'service') {
    return { amount: listing.price_per_night, unit: fa.card.from };
  }
  return { amount: listing.price_per_night, unit: fa.card.night };
}

export function ListingCard({ listing, compact, onToggleWishlist }: Props) {
  const photo =
    listing.photos?.[0] ||
    'https://images.unsplash.com/photo-1502672260266-1c1ef2d936bb?auto=format&fit=crop&w=800&q=80';
  const rating = listing.avg_rating ? Number(listing.avg_rating).toFixed(1) : null;
  const reviewCount = listing.review_count ?? 0;
  const locationLine = [listing.city, listing.country].filter(Boolean).join('، ');
  const { amount, unit } = priceLabel(listing);
  const offering = listing.offering_type ?? 'home';

  return (
    <article className={`listing-card${compact ? ' listing-card--compact' : ''}`}>
      <div className="listing-card__media">
        <Link to={`/listing/${listing.id}`} tabIndex={-1} aria-hidden>
          <img src={photo} alt="" loading="lazy" />
        </Link>
        {onToggleWishlist && (
          <button
            type="button"
            className="listing-card__wish"
            aria-label={fa.card.wishlist}
            onClick={(e) => {
              e.preventDefault();
              onToggleWishlist(listing.id, !!listing.is_wishlisted);
            }}
          >
            {listing.is_wishlisted ? '♥' : '♡'}
          </button>
        )}
      </div>
      <Link to={`/listing/${listing.id}`} className="listing-card__body">
        <div className="listing-card__row">
          <h3 className="listing-card__title">{listing.title}</h3>
          {rating && (
            <span className="listing-card__rating">
              ★ {rating}
              {reviewCount > 0 && compact && (
                <span className="listing-card__review-count"> ({reviewCount})</span>
              )}
            </span>
          )}
        </div>
        <p className="listing-card__address">{locationLine}</p>
        <p className="listing-card__price">
          <strong>{amount.toLocaleString('fa-IR')}</strong>
          <span className="muted listing-card__price-unit">
            {unit === fa.card.from ? ` ${unit}` : ` / ${unit}`}
          </span>
          {listing.instant_book && offering === 'home' && (
            <span className="listing-card__badge">{fa.card.instant}</span>
          )}
        </p>
      </Link>
    </article>
  );
}
