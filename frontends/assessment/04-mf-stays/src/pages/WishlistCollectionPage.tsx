import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { staysApi, type Listing } from '../api/client';
import { ListingCard } from '../components/ListingCard';
import { useAuth } from '../context/AuthContext';
import { useWishlistHeart } from '../hooks/useWishlistHeart';
import { en } from '../i18n/en';

export function WishlistCollectionPage() {
  const { collectionId } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [items, setItems] = useState<Listing[]>([]);
  const [title, setTitle] = useState('Wishlist');

  const { toggleWishlist, wishlistModal } = useWishlistHeart((id, wishlisted) => {
    if (!wishlisted) {
      setItems((p) => p.filter((x) => x.id !== id));
    } else {
      setItems((p) => p.map((x) => (x.id === id ? { ...x, is_wishlisted: true } : x)));
    }
  });

  useEffect(() => {
    if (!user || !collectionId) return;
    staysApi.wishlistCollectionItems(Number(collectionId)).then((r) => setItems(r.data));
    staysApi.wishlistCollections().then((r) => {
      const c = r.data.find((x) => x.id === Number(collectionId));
      if (c) setTitle(c.name);
    });
  }, [user, collectionId]);

  if (!user) {
    return (
      <div className="container page">
        <p>
          Please <Link to="/login">log in</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="container page">
      <button type="button" className="detail-back" onClick={() => nav('/wishlist')}>
        ← {en.detail.back}
      </button>
      <h1>{title}</h1>
      <div className="card-grid">
        {items.map((l) => (
          <ListingCard key={l.id} listing={l} onToggleWishlist={toggleWishlist} />
        ))}
      </div>
      {wishlistModal}
    </div>
  );
}
