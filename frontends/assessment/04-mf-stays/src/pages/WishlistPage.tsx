import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { staysApi, type WishlistCollection } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { en, t } from '../i18n/en';

export function WishlistPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [collections, setCollections] = useState<WishlistCollection[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    staysApi.wishlistCollections().then((r) => setCollections(r.data));
  }, [user]);

  if (!user) {
    return (
      <div className="container page">
        <p>
          Please <Link to="/login">log in</Link> to see wishlists.
        </p>
      </div>
    );
  }

  const createCollection = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const r = await staysApi.createWishlistCollection(name);
      setCollections((p) => [r.data, ...p]);
      setNewName('');
      setCreating(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not create');
    }
  };

  return (
    <div className="container page">
      <header className="wishlist-page__head">
        <h1>{en.wishlist.title}</h1>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setCreating(true)}>
          + {en.wishlist.createNew}
        </button>
      </header>

      {creating && (
        <div className="wishlist-page__create">
          <input
            className="wishlist-pick-modal__input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={en.wishlist.newNamePlaceholder}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') createCollection();
            }}
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={createCollection}>
            {en.wishlist.createAndSave}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(false)}>
            {en.wishlist.cancel}
          </button>
        </div>
      )}

      {error && <p className="error">{error}</p>}

      {collections.length === 0 && !creating && <p className="muted">{en.wishlist.empty}</p>}

      <div className="wishlist-collections-grid">
        {collections.map((c) => (
          <button
            key={c.id}
            type="button"
            className="wishlist-collection-card"
            onClick={() => nav(`/wishlist/${c.id}`)}
          >
            <div className="wishlist-collection-card__cover">
              {c.preview_photo ? (
                <img src={c.preview_photo} alt="" />
              ) : (
                <span className="wishlist-collection-card__placeholder">♡</span>
              )}
            </div>
            <strong>{c.name}</strong>
            <span className="muted">{t(en.wishlist.stays, { count: c.item_count })}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
