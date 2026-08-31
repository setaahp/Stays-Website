import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Listing } from '../api/client';
import {
  categoriesForOffering,
  categorySearchExtra,
  findCategoryListing,
  type OfferingKind,
} from '../config/categories';
import { IconChevronLeft, IconChevronRight, IconFilter } from './icons/SabatIcons';
import { useI18n } from '../i18n/LocaleContext';
import { buildPinnedSearchUrl } from '../utils/pinnedSearch';
import { ListingPhoto } from './ListingPhoto';

type HomeCategoryNavProps = {
  listings: Listing[];
  offeringType?: OfferingKind;
  sticky?: boolean;
  className?: string;
};

function listingPhoto(listing: Listing): string | null {
  const photos = Array.isArray(listing.photos) ? listing.photos : [];
  const first = photos[0];
  return typeof first === 'string' && first ? first : null;
}

/** Homepage category carousel — each card opens full SearchPage via pinned params. */
export function HomeCategoryNav({
  listings,
  offeringType = 'home',
  sticky,
  className = '',
}: HomeCategoryNavProps) {
  const { m, t } = useI18n();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const categories = categoriesForOffering(offeringType).filter((c) => c.id !== 'all');

  const cards = useMemo(() => {
    const used = new Set<number>();
    return categories
      .map((cat) => {
        const listing =
          findCategoryListing(
            listings.filter((l) => !used.has(l.id)),
            cat.id,
            offeringType,
          ) ?? findCategoryListing(listings, cat.id, offeringType);
        if (!listing) return null;
        used.add(listing.id);

        const catLabel = m.categories[cat.id as keyof typeof m.categories] ?? cat.id;
        const pinnedReason = t(m.home.pinnedCategoryNear, {
          category: catLabel,
          city: listing.city,
        });

        return {
          cat,
          listing,
          catLabel,
          to: buildPinnedSearchUrl({
            pinnedListingId: listing.id,
            pinnedReason,
            offeringType,
            city: listing.city,
            extra: categorySearchExtra(cat.id),
          }),
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));
  }, [categories, listings, m.categories, m.home.pinnedCategoryNear, offeringType, t]);

  if (!cards.length) return null;

  const scroll = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * -el.clientWidth * 0.75, behavior: 'smooth' });
  };

  return (
    <div
      className={`zw-catnav zw-catnav--home${sticky ? ' zw-catnav--sticky' : ''}${className ? ` ${className}` : ''}`}
    >
      <div className="zw-catnav__inner zw-catnav__inner--cats-only">
        <div className="zw-catnav__rail">
          <button
            type="button"
            className="zw-catnav__arrow zw-catnav__arrow--prev"
            onClick={() => scroll(-1)}
            aria-label={m.home.categoryScrollPrev}
          >
            <IconChevronRight size={14} />
          </button>

          <div className="zw-catnav__scroller zw-catnav__scroller--cards" ref={scrollerRef} role="list">
            {cards.map(({ cat, listing, catLabel, to }) => {
              const photo = listingPhoto(listing);
              const Icon = cat.Icon;
              return (
                <Link
                  key={cat.id}
                  to={to}
                  role="listitem"
                  className="zw-catnav__card"
                  aria-label={catLabel}
                >
                  <span className="zw-catnav__card-media">
                    {photo ? (
                      <ListingPhoto src={photo} alt="" loading="lazy" />
                    ) : (
                      <span className="zw-catnav__card-fallback" aria-hidden>
                        <Icon size={28} />
                      </span>
                    )}
                  </span>
                  <span className="zw-catnav__card-label">{catLabel}</span>
                  <span className="zw-catnav__card-sub muted">{listing.city}</span>
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            className="zw-catnav__arrow zw-catnav__arrow--next"
            onClick={() => scroll(1)}
            aria-label={m.home.categoryScrollNext}
          >
            <IconChevronLeft size={14} />
          </button>
        </div>

        <Link to="/search?offering_type=home" className="zw-catnav__filters" aria-label={m.filters}>
          <IconFilter size={16} />
          <span>{m.filters}</span>
        </Link>
      </div>
    </div>
  );
}
