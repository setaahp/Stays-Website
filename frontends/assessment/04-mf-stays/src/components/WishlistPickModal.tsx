import { useEffect, useState } from 'react';
import { staysApi, type WishlistCollection } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';

type Props = {
  listingId: number;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  /** Anchor for popover positioning (optional). */
  anchorEl?: HTMLElement | null;
};

export function WishlistPickModal({ listingId, open, onClose, onSaved }: Props) {
  const { m, t } = useI18n();
  const [collections, setCollections] = useState<WishlistCollection[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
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
    Promise.all([staysApi.wishlistCollections(), staysApi.wishlistMembership(listingId)])
      .then(([cols, mem]) => {
        setCollections(cols.data);
        const ids = new Set(mem.data.collection_ids);
        // Pre-check My Wishlist / first list when not yet saved anywhere
        if (ids.size === 0 && cols.data[0]) ids.add(cols.data[0].id);
        setSelected(ids);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [open, listingId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    const ids = [...selected];
    if (!ids.length && !creating) {
      setError(m.wishlist.pickOne);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (creating && newName.trim()) {
        const created = await staysApi.createWishlistCollection(newName.trim());
        ids.push(created.data.id);
      }
      if (!ids.length) {
        setError(m.wishlist.pickOne);
        return;
      }
      // Sync membership: add selected, remove unchecked existing
      const mem = await staysApi.wishlistMembership(listingId);
      const current = new Set(mem.data.collection_ids);
      const target = new Set(ids);
      await Promise.all([
        ...[...target]
          .filter((id) => !current.has(id))
          .map((id) => staysApi.addToWishlistCollection(id, listingId)),
        ...[...current]
          .filter((id) => !target.has(id))
          .map((id) => staysApi.removeFromWishlistCollection(id, listingId)),
      ]);
      // Ensure flat wishlist row if any selected
      if (target.size) await staysApi.addWishlist(listingId, [...target]);
      else await staysApi.removeWishlist(listingId);
      onSaved();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : m.wishlist.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop wishlist-pick-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card wishlist-pick-modal wishlist-pick-popover"
        role="dialog"
        aria-labelledby="wishlist-pick-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="wishlist-pick-modal__head">
          <h2 id="wishlist-pick-title">{m.wishlist.saveTo}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label={m.wishlist.cancel}>
            ×
          </button>
        </header>

        {loading && <p className="muted">{m.detail.loading}</p>}
        {error && <p className="error">{error}</p>}

        {!loading && (
          <ul className="wishlist-pick-modal__list">
            {collections.map((c) => (
              <li key={c.id}>
                <label className="wishlist-pick-modal__check">
                  <input
                    type="checkbox"
                    checked={selected.has(c.id)}
                    disabled={saving}
                    onChange={() => toggle(c.id)}
                  />
                  <span className="wishlist-pick-modal__name">{c.name}</span>
                  <span className="muted">{t(m.wishlist.stays, { count: String(c.item_count) })}</span>
                </label>
              </li>
            ))}
          </ul>
        )}

        <div className="wishlist-pick-modal__new">
          {creating ? (
            <input
              className="wishlist-pick-modal__input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={m.wishlist.newNamePlaceholder}
              autoFocus
              disabled={saving}
            />
          ) : (
            <button type="button" className="wishlist-pick-modal__create-link" onClick={() => setCreating(true)}>
              + {m.wishlist.createNew}
            </button>
          )}
        </div>

        <div className="wishlist-pick-modal__foot">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={saving}>
            {m.wishlist.cancel}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void save()} disabled={saving}>
            {saving ? m.wishlist.saving : m.wishlist.done}
          </button>
        </div>
      </div>
    </div>
  );
}
