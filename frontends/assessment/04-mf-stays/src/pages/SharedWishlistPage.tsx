import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { staysApi, type Listing } from '../api/client';
import { ListingCard } from '../components/ListingCard';
import { useI18n } from '../i18n/LocaleContext';

/** Public shared wishlist — no login required */
export function SharedWishlistPage() {
  const { token } = useParams();
  const { m } = useI18n();
  const [name, setName] = useState('');
  const [items, setItems] = useState<Listing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    staysApi
      .getSharedWishlist(token)
      .then((r) => {
        setName(r.data.name);
        setItems(r.data.listings);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="container page">
        <p className="muted">{m.detail.loading}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container page">
        <p className="error">{error}</p>
        <Link to="/">{m.placeholder.backHome}</Link>
      </div>
    );
  }

  return (
    <div className="container page">
      <p className="muted">{m.wishlist.sharedHint}</p>
      <h1>{name || m.wishlist.sharedTitle}</h1>
      <div className="card-grid" style={{ marginTop: 24 }}>
        {items.map((l) => (
          <ListingCard key={l.id} listing={l} />
        ))}
      </div>
      {items.length === 0 && <p className="muted">{m.wishlist.empty}</p>}
    </div>
  );
}
