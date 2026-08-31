import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { staysApi, type WishlistCollection } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { ListingPhoto } from '../components/ListingPhoto';

function CollectionCover({ photos }: { photos: string[] }) {
  const shots = photos.slice(0, 4);
  if (shots.length === 0) {
    return <span className="wishlist-collection-card__placeholder">♡</span>;
  }
  if (shots.length === 1) {
    return <ListingPhoto src={shots[0]} alt="" />;
  }
  return (
    <div className={`wishlist-collage wishlist-collage--${Math.min(shots.length, 4)}`}>
      {shots.map((src, i) => (
        <ListingPhoto key={`${src}-${i}`} src={src} alt="" />
      ))}
    </div>
  );
}

export function WishlistPage() {
  const { m, t } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  const [collections, setCollections] = useState<WishlistCollection[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = () => {
    setLoading(true);
    staysApi
      .wishlistCollections()
      .then((r) => setCollections(r.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!user) return;
    reload();
  }, [user]);

  if (!user) {
    return (
      <div className="container page">
        <p>
          <Link to="/login">{m.nav.login}</Link>
        </p>
      </div>
    );
  }

  const createCollection = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const r = await staysApi.createWishlistCollection(name);
      setCollections((p) => [...p, r.data]);
      setNewName('');
      setCreating(false);
      nav(`/wishlist/${r.data.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : m.wishlist.createFailed);
    }
  };

  return (
    <div className="container page zw-wishlist-page">
      <header className="wishlist-page__head">
        <h1>{m.wishlist.title}</h1>
      </header>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">{m.detail.loading}</p>}

      <div className="wishlist-collections-grid">
        {collections.map((c) => {
          const photos = c.preview_photos?.length
            ? c.preview_photos
            : c.preview_photo
              ? [c.preview_photo]
              : [];
          return (
            <button
              key={c.id}
              type="button"
              className="wishlist-collection-card"
              onClick={() => nav(`/wishlist/${c.id}`)}
            >
              <div className="wishlist-collection-card__cover">
                <CollectionCover photos={photos} />
              </div>
              <strong>{c.name}</strong>
              <span className="muted">{t(m.wishlist.stays, { count: String(c.item_count) })}</span>
            </button>
          );
        })}

        <div className="wishlist-collection-card wishlist-collection-card--create">
          {creating ? (
            <div className="wishlist-collection-card__create-form">
              <input
                className="wishlist-pick-modal__input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={m.wishlist.newNamePlaceholder}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void createCollection();
                  if (e.key === 'Escape') setCreating(false);
                }}
              />
              <div className="wishlist-collection-card__create-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(false)}>
                  {m.wishlist.cancel}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!newName.trim()}
                  onClick={() => void createCollection()}
                >
                  {m.wishlist.createNew}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="wishlist-collection-card__create-btn"
              onClick={() => setCreating(true)}
            >
              <span className="wishlist-collection-card__plus">+</span>
              <span>{m.wishlist.createWishlist}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
