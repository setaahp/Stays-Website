import { useEffect, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Listing } from '../api/client';
import { IconChevronLeft, IconChevronRight, IconStar } from '../design-system/icons';
import { getMessages, useI18n } from '../i18n/LocaleContext';
import { useCurrency } from '../context/CurrencyContext';
import { formatSummaryDates } from '../utils/searchDates';
import { nightsBetween } from '../utils/dates';

type Props = {
  listing: Listing;
  compact?: boolean;
  onToggleWishlist?: (id: number, wishlisted: boolean) => void;
  /** When search included dates — shown as row-2 subtext. */
  searchCheckIn?: string;
  searchCheckOut?: string;
};

const PROPERTY_LABELS: Record<string, { fa: string; en: string }> = {
  villa: { fa: 'ویلا', en: 'Villa' },
  house: { fa: 'خانه', en: 'House' },
  apartment: { fa: 'آپارتمان', en: 'Apartment' },
  cabin: { fa: 'کلبه', en: 'Cabin' },
  townhouse: { fa: 'تاون‌هاوس', en: 'Townhouse' },
  guesthouse: { fa: 'مهمان‌سرا', en: 'Guesthouse' },
  hotel: { fa: 'هتل', en: 'Hotel' },
};

function priceUnit(listing: Listing): string {
  const m = getMessages();
  const offering = listing.offering_type ?? 'home';
  if (offering === 'experience') return m.card.person;
  if (offering === 'service') return m.card.from;
  return m.card.night;
}

function formatDuration(minutes: number | null | undefined, locale: string): string | null {
  if (!minutes || minutes <= 0) return null;
  if (minutes >= 60) {
    const hours = Math.round((minutes / 60) * 10) / 10;
    const n = hours.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en');
    return locale === 'fa' ? `${n} ساعت` : `${n} hr`;
  }
  const n = minutes.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en');
  return locale === 'fa' ? `${n} دقیقه` : `${n} min`;
}

function isGuestFavorite(listing: Listing): boolean {
  const rating = Number(listing.avg_rating ?? 0);
  const reviews = listing.review_count ?? 0;
  return rating >= 4.9 && reviews >= 10;
}

function cardNightlyPrice(
  listing: Listing,
  checkIn?: string,
  checkOut?: string,
): { nightly: number; original: number | null } {
  const base = listing.price_per_night;
  let nightly = base;

  if (checkIn && listing.price_overrides?.[checkIn] != null) {
    nightly = Number(listing.price_overrides[checkIn]);
  }

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const discounts = listing.pricing_discounts;
  if (nights >= 28 && discounts?.monthly_pct) {
    nightly = Math.round(nightly * (1 - discounts.monthly_pct / 100));
  } else if (nights >= 7 && discounts?.weekly_pct) {
    nightly = Math.round(nightly * (1 - discounts.weekly_pct / 100));
  }

  const original = nightly < base ? base : null;
  return { nightly, original };
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden className="listing-card__heart-svg">
      <path
        className="listing-card__heart-path"
        d="M16 28c-0.5 0-1-.2-1.4-.6C9.2 22.2 4 17.4 4 12.2 4 8.6 6.8 6 10.2 6c2 0 3.8 1 4.8 2.5C16 7 17.8 6 19.8 6 23.2 6 26 8.6 26 12.2c0 5.2-5.2 10-10.6 15.2-.4.4-.9.6-1.4.6z"
        fill={filled ? '#FF385C' : 'transparent'}
        stroke="#fff"
        strokeWidth="2"
      />
      {!filled && (
        <path
          className="listing-card__heart-outline"
          d="M16 28c-0.5 0-1-.2-1.4-.6C9.2 22.2 4 17.4 4 12.2 4 8.6 6.8 6 10.2 6c2 0 3.8 1 4.8 2.5C16 7 17.8 6 19.8 6 23.2 6 26 8.6 26 12.2c0 5.2-5.2 10-10.6 15.2-.4.4-.9.6-1.4.6z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        />
      )}
    </svg>
  );
}

/** Skeleton matching listing card layout (1.4 spec). */
export function ListingCardSkeleton({ compact }: { compact?: boolean }) {
  return (
    <div
      className={`listing-card-skel${compact ? ' listing-card-skel--compact' : ''}`}
      aria-hidden
    >
      <div className="listing-card-skel__media ds-skeleton" />
      <div className="listing-card-skel__body">
        <div className="listing-card-skel__row">
          <div className="ds-skeleton listing-card-skel__title" />
          <div className="ds-skeleton listing-card-skel__rating" />
        </div>
        <div className="ds-skeleton listing-card-skel__line" />
        <div className="ds-skeleton listing-card-skel__line listing-card-skel__line--short" />
        <div className="ds-skeleton listing-card-skel__price" />
      </div>
    </div>
  );
}

/** Airbnb-like listing card — carousel, guest favorite, 4-row body. */
export function ListingCard({
  listing,
  compact,
  onToggleWishlist,
  searchCheckIn,
  searchCheckOut,
}: Props) {
  const { m, locale } = useI18n();
  const { formatPrice } = useCurrency();
  const photos =
    listing.photos?.length
      ? listing.photos
      : ['https://images.unsplash.com/photo-1502672260266-1c1ef2d936bb?auto=format&fit=crop&w=800&q=80'];
  const [photoIndex, setPhotoIndex] = useState(0);
  const [heartPop, setHeartPop] = useState(false);
  const [wishLocal, setWishLocal] = useState(!!listing.is_wishlisted);
  const [imgLoaded, setImgLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const touchStartX = useRef<number | null>(null);

  const reviews = listing.review_count ?? 0;
  const rating = reviews > 0 && listing.avg_rating ? Number(listing.avg_rating).toFixed(1) : null;
  const unit = priceUnit(listing);
  const offering = listing.offering_type ?? 'home';
  const headline = listing.city || listing.title;
  const guestFavorite = isGuestFavorite(listing);
  const { nightly, original } = cardNightlyPrice(listing, searchCheckIn, searchCheckOut);

  useEffect(() => {
    setWishLocal(!!listing.is_wishlisted);
  }, [listing.is_wishlisted]);

  useEffect(() => {
    setImgLoaded(false);
    const el = imgRef.current;
    if (el?.complete && el.naturalWidth > 0) setImgLoaded(true);
  }, [photoIndex, listing.id]);

  const typeLabel = (() => {
    if (offering === 'experience') return m.nav.experiences;
    if (offering === 'service') return m.nav.services;
    const mapped = PROPERTY_LABELS[listing.property_type];
    if (mapped) return locale === 'fa' ? mapped.fa : mapped.en;
    return listing.property_type?.replace(/_/g, ' ') || m.nav.destinations;
  })();

  const capacitySummary =
    offering === 'home'
      ? [
          listing.bedrooms
            ? `${listing.bedrooms.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en')} ${m.detail.bedrooms}`
            : null,
          listing.max_guests
            ? `${listing.max_guests.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en')} ${m.detail.guests}`
            : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : formatDuration(listing.duration_minutes, locale) || '';

  const subtextRow =
    searchCheckIn || searchCheckOut
      ? formatSummaryDates(searchCheckIn ?? '', searchCheckOut ?? '', locale === 'fa' ? 'fa' : 'en')
      : listing.title !== headline
        ? listing.title
        : listing.country || '';

  const stopNav = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const showPrev = (e: MouseEvent) => {
    stopNav(e);
    setPhotoIndex((i) => (i - 1 + photos.length) % photos.length);
  };

  const showNext = (e: MouseEvent) => {
    stopNav(e);
    setPhotoIndex((i) => (i + 1) % photos.length);
  };

  const onTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const onTouchEnd = (e: TouchEvent) => {
    if (touchStartX.current == null || photos.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    if (Math.abs(dx) > 48) {
      setPhotoIndex((i) =>
        dx > 0 ? (i - 1 + photos.length) % photos.length : (i + 1) % photos.length,
      );
    }
    touchStartX.current = null;
  };

  const onWish = (e: MouseEvent) => {
    stopNav(e);
    if (!onToggleWishlist) return;
    setHeartPop(true);
    window.setTimeout(() => setHeartPop(false), 240);
    setWishLocal((v) => !v);
    onToggleWishlist(listing.id, !!listing.is_wishlisted);
  };

  const detailUrl = `/listing/${listing.id}`;

  return (
    <article className={`listing-card zw-card${compact ? ' listing-card--compact' : ''}`}>
      <Link to={detailUrl} className="listing-card__link">
        <div
          className="listing-card__media"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <img
            ref={imgRef}
            src={photos[photoIndex]}
            alt=""
            loading="lazy"
            decoding="async"
            className={imgLoaded ? 'is-loaded' : ''}
            onLoad={() => setImgLoaded(true)}
            draggable={false}
          />

          {guestFavorite && (
            <span className="listing-card__fav-badge">{m.filtersModal.guestFavorite}</span>
          )}

          {photos.length > 1 && (
            <>
              <button
                type="button"
                className="listing-card__nav listing-card__nav--prev"
                onClick={showPrev}
                aria-label={m.search.back}
              >
                <IconChevronRight size={14} />
              </button>
              <button
                type="button"
                className="listing-card__nav listing-card__nav--next"
                onClick={showNext}
                aria-label={m.search.next}
              >
                <IconChevronLeft size={14} />
              </button>
              <div className="listing-card__dots" aria-hidden>
                {photos.slice(0, 5).map((_, i) => (
                  <span key={i} className={i === photoIndex % 5 ? 'is-active' : ''} />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="listing-card__body">
          <div className="listing-card__row">
            <h3 className="listing-card__title">{headline}</h3>
            {rating && (
              <span className="listing-card__rating">
                <IconStar size={12} filled className="listing-card__star" />
                {rating}
              </span>
            )}
          </div>
          {subtextRow ? <p className="listing-card__sub">{subtextRow}</p> : null}
          <p className="listing-card__meta">
            {[typeLabel, capacitySummary].filter(Boolean).join(' · ') || '\u00a0'}
          </p>
          <p className="listing-card__price">
            {unit === m.card.from && <span className="listing-card__price-unit">{unit} </span>}
            <strong>{formatPrice(nightly)}</strong>
            {unit !== m.card.from && <span className="listing-card__price-unit"> / {unit}</span>}
            {original != null && (
              <span className="listing-card__price-was">{formatPrice(original)}</span>
            )}
          </p>
        </div>
      </Link>

      {onToggleWishlist && (
        <button
          type="button"
          className={`listing-card__wish${wishLocal ? ' is-on' : ''}${heartPop ? ' is-pop' : ''}`}
          aria-label={m.card.wishlist}
          aria-pressed={wishLocal}
          onClick={onWish}
        >
          <HeartIcon filled={wishLocal} />
        </button>
      )}
    </article>
  );
}
