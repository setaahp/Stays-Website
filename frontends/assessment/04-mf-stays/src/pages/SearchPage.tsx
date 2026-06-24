import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { staysApi, type Listing } from '../api/client';
import { SearchBar } from '../components/SearchBar';
import { ListingCard } from '../components/ListingCard';
import { useWishlistHeart } from '../hooks/useWishlistHeart';

export function SearchPage() {
  const [params] = useSearchParams();
  const [listings, setListings] = useState<Listing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const query = {
    city: params.get('city') ?? '',
    check_in: params.get('check_in') ?? '',
    check_out: params.get('check_out') ?? '',
    guests: params.get('guests') ?? '1',
    adults: params.get('adults') ?? '',
    children: params.get('children') ?? '',
    infants: params.get('infants') ?? '',
    pets: params.get('pets') ?? '',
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
    staysApi
      .searchListings(q)
      .then((r) => setListings(r.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [params.toString()]);

  return (
    <div className="page">
      <div className="container">
        <SearchBar initial={query} compact />
        <h2 style={{ margin: '24px 0 8px' }}>
          {loading ? 'Searching…' : `${listings.length} stays`}
          {query.city ? ` in ${query.city}` : ''}
        </h2>
        {error && <p className="error">{error}</p>}
        <div className="card-grid" style={{ marginTop: 24 }}>
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} onToggleWishlist={toggleWishlist} />
          ))}
        </div>
      </div>
      {wishlistModal}
    </div>
  );
}
