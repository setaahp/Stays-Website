import { useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Listing } from '../api/client';
import { ListingCard, ListingCardSkeleton } from './ListingCard';
import { IconChevronLeft, IconChevronRight } from './icons/SabatIcons';
import { useReveal } from '../hooks/useReveal';

type Props = {
  title: string;
  subtitle?: string;
  listings: Listing[];
  href?: string;
  showAllLabel?: string;
  loading?: boolean;
  skeletonCount?: number;
  onToggleWishlist?: (id: number, wishlisted: boolean) => void;
  /** When true, listing cards show a single static cover photo (no carousel). */
  staticPhoto?: boolean;
};

function RailSkeleton({ count }: { count: number }) {
  return (
    <div className="listing-row__track listing-row__track--skel" role="presentation" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="listing-row__item">
          <ListingCardSkeleton />
        </div>
      ))}
    </div>
  );
}

/** Horizontal listing rail — Airbnb “Popular homes in …” pattern. */
export function ListingRow({
  title,
  subtitle,
  listings,
  href,
  showAllLabel = 'مشاهده همه',
  loading,
  skeletonCount = 6,
  onToggleWishlist,
  staticPhoto,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const revealRef = useReveal<HTMLElement>();

  if (!loading && !listings.length) return null;

  const scroll = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * -el.clientWidth * 0.85, behavior: 'smooth' });
  };

  return (
    <section className="listing-row zw-rail zw-reveal" ref={revealRef}>
      <div className="listing-row__head">
        <div className="listing-row__head-text">
          {href ? (
            <Link to={href} className="listing-row__title-link">
              <h2 className="listing-row__title">{title}</h2>
            </Link>
          ) : (
            <h2 className="listing-row__title">{title}</h2>
          )}
          {subtitle && <p className="listing-row__subtitle">{subtitle}</p>}
        </div>
        <div className="listing-row__controls">
          {href && (
            <Link to={href} className="listing-row__show-all">
              {showAllLabel}
            </Link>
          )}
          <button type="button" className="listing-row__arrow" onClick={() => scroll(-1)} aria-label="قبلی">
            <IconChevronRight size={16} />
          </button>
          <button type="button" className="listing-row__arrow" onClick={() => scroll(1)} aria-label="بعدی">
            <IconChevronLeft size={16} />
          </button>
        </div>
      </div>
      {loading ? (
        <RailSkeleton count={skeletonCount} />
      ) : (
        <div className="listing-row__track" role="list" ref={trackRef}>
          {listings.map((l) => (
            <div key={l.id} className="listing-row__item" role="listitem">
              <ListingCard listing={l} onToggleWishlist={onToggleWishlist} staticPhoto={staticPhoto} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
