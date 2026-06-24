import { useEffect, useState } from 'react';
import { staysApi, type WishlistCollection } from '../api/client';
import { en } from '../i18n/en';

type Props = {
  listingId: number;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
};

export function WishlistPickModal({ listingId, open, onClose, onSaved }: Props) {
  const [collections, setCollections] = useState<WishlistCollection[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCreating(false);
    setNewName('');
    setLoading(true);
    staysApi
      .wishlistCollections()
      .then((r) => setCollections(r.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [open, listingId]);

  if (!open) return null;

  const saveTo = async (collectionId: number) => {
    setSaving(true);
    setError(null);
    try {
      await staysApi.addToWishlistCollection(collectionId, listingId);
      onSaved();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const createAndSave = async () => {
    const name = newName.trim();
    if (!name) return;
    setSaving(true);
    setError(null);
    try {
      const created = await staysApi.createWishlistCollection(name);
      await staysApi.addToWishlistCollection(created.data.id, listingId);
      onSaved();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not create wishlist');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card wishlist-pick-modal"
        role="dialog"
        aria-labelledby="wishlist-pick-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="wishlist-pick-modal__head">
          <h2 id="wishlist-pick-title">{en.wishlist.saveTo}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label={en.detail.closeCalendar}>
            ×
          </button>
        </header>

        {loading && <p className="muted">{en.detail.loading}</p>}
        {error && <p className="error">{error}</p>}

        {!loading && (
          <ul className="wishlist-pick-modal__list">
            {collections.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="wishlist-pick-modal__option"
                  disabled={saving}
                  onClick={() => saveTo(c.id)}
                >
                  <span className="wishlist-pick-modal__name">{c.name}</span>
                  <span className="muted">
                    {c.item_count} {c.item_count === 1 ? 'stay' : 'stays'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="wishlist-pick-modal__new">
          {creating ? (
            <>
              <input
                className="wishlist-pick-modal__input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={en.wishlist.newNamePlaceholder}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') createAndSave();
                }}
              />
              <div className="wishlist-pick-modal__new-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(false)}>
                  {en.wishlist.cancel}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={saving || !newName.trim()}
                  onClick={createAndSave}
                >
                  {en.wishlist.createAndSave}
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="btn btn-outline btn-block" onClick={() => setCreating(true)}>
              + {en.wishlist.createNew}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
