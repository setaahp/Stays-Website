import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { staysApi, type Listing } from '../api/client';
import { SearchBar } from '../components/SearchBar';
import { ListingCard } from '../components/ListingCard';
import { useWishlistHeart } from '../hooks/useWishlistHeart';
import { fa, t } from '../i18n/fa';

type OfferingType = 'home' | 'experience' | 'service';

function parseOfferingType(raw: string | null): OfferingType | null {
  if (raw === 'home' || raw === 'experience' || raw === 'service') return raw;
  return null;
}

function resultTitle(count: number, city: string, offering: OfferingType | null) {
  const n = count.toLocaleString('fa-IR');
  const kind = offering ?? 'home';
  if (city) {
    if (kind === 'experience') return t(fa.search.resultsExperienceIn, { count: n, city });
    if (kind === 'service') return t(fa.search.resultsServiceIn, { count: n, city });
    return t(fa.search.resultsHomeIn, { count: n, city });
  }
  if (kind === 'experience') return t(fa.search.resultsExperience, { count: n });
  if (kind === 'service') return t(fa.search.resultsService, { count: n });
  return t(fa.search.resultsHome, { count: n });
}

export function SearchPage() {
  const [params] = useSearchParams();
  const [listings, setListings] = useState<Listing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const offeringType = parseOfferingType(params.get('offering_type') ?? params.get('offering'));

  const query = {
    city: params.get('city') ?? '',
    check_in: params.get('check_in') ?? '',
    check_out: params.get('check_out') ?? '',
    guests: params.get('guests') ?? '1',
    adults: params.get('adults') ?? '',
    children: params.get('children') ?? '',
    infants: params.get('infants') ?? '',
    pets: params.get('pets') ?? '',
    offering_type: offeringType ?? '',
  };

  const { toggleWishlist, wishlistModal } = useWishlistHeart((id, wishlisted) => {
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, is_wishlisted: wishlisted } : l)));
  });

  useEffect(() => {
    setLoading(true);
    const q: Record<string, string> = { guests: query.guests };
    if (query.city) q.city = query.city;
    if (query.check_in) q.check_in = query.check_in;
    if (query.check_out) q.check_out = query.check_out;
    if (offeringType) q.offering_type = offeringType;
    staysApi
      .searchListings(q)
      .then((r) => setListings(r.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [params.toString()]);

  const eyebrow =
    offeringType === 'experience'
      ? fa.nav.experiences
      : offeringType === 'service'
        ? fa.nav.services
        : offeringType === 'home'
          ? fa.nav.destinations
          : fa.search.question;

  const title = loading
    ? 'داریم جاهای دنج را پیدا می‌کنیم…'
    : resultTitle(listings.length, query.city, offeringType);

  return (
    <div className="page">
      <div className="container">
        <header className="sabat-section__head" style={{ marginBottom: 20 }}>
          <span className="sabat-section__eyebrow">{eyebrow}</span>
          <h1 className="sabat-section__title" style={{ fontSize: '1.75rem' }}>
            {title}
          </h1>
        </header>
        <SearchBar initial={query} compact />
        {error && <p className="error">{error}</p>}
        {!loading && listings.length === 0 && (
          <p className="muted" style={{ marginTop: 28, lineHeight: 1.8 }}>
            چیزی با این فیلتر پیدا نشد. تاریخ یا مقصد را کمی بازتر کن تا گزینه‌های آرام‌تری
            نشون بدیم.
          </p>
        )}
        <div className="card-grid" style={{ marginTop: 28 }}>
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} onToggleWishlist={toggleWishlist} />
          ))}
        </div>
      </div>
      {wishlistModal}
    </div>
  );
}
