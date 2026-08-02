import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { staysApi, type Listing, type WishlistCollection } from '../api/client';
import { ListingCard } from '../components/ListingCard';
import { useAuth } from '../context/AuthContext';
import { useWishlistHeart } from '../hooks/useWishlistHeart';
import { IconChevronLeft } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { useToast } from '../components/Toast';

export function WishlistCollectionPage() {
  const { m } = useI18n();
  const { showToast } = useToast();
  const { collectionId } = useParams();
  const cid = Number(collectionId);
  const { user } = useAuth();
  const nav = useNavigate();
  const [items, setItems] = useState<Listing[]>([]);
  const [collections, setCollections] = useState<WishlistCollection[]>([]);
  const [title, setTitle] = useState('Wishlist');
  const [isShared, setIsShared] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const { toggleWishlist, wishlistModal } = useWishlistHeart(
    (id, wishlisted) => {
      if (!wishlisted) {
        setItems((p) => p.filter((x) => x.id !== id));
      } else {
        setItems((p) => p.map((x) => (x.id === id ? { ...x, is_wishlisted: true } : x)));
      }
    },
    { collectionId: Number.isFinite(cid) ? cid : undefined },
  );

  const reloadMeta = () =>
    staysApi.wishlistCollections().then((r) => {
      setCollections(r.data);
      const c = r.data.find((x) => x.id === cid);
      if (c) {
        setTitle(c.name);
        setIsShared(Boolean(c.is_shared || c.share_token));
        if (c.share_token) {
          setShareUrl(`${window.location.origin}/stays/wishlist/shared/${c.share_token}`);
        } else {
          setShareUrl(null);
        }
      }
    });

  useEffect(() => {
    if (!user || !Number.isFinite(cid)) return;
    staysApi.wishlistCollectionItems(cid).then((r) => setItems(r.data));
    void reloadMeta();
  }, [user, cid]);

  async function setShareable(enabled: boolean) {
    if (!Number.isFinite(cid)) return;
    setSharing(true);
    try {
      const res = await staysApi.shareWishlistCollection(cid, enabled);
      setIsShared(Boolean(res.data.is_shared && res.data.share_token));
      if (res.data.path && res.data.share_token) {
        const url = `${window.location.origin}/stays${res.data.path}`;
        setShareUrl(url);
        if (enabled) {
          try {
            await navigator.clipboard.writeText(url);
            showToast(m.wishlist.shareCopied, 'success');
          } catch {
            /* ignore */
          }
        } else {
          showToast(m.wishlist.shareOff, 'info');
        }
      } else {
        setShareUrl(null);
      }
      await reloadMeta();
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.wishlist.shareFailed, 'error');
    } finally {
      setSharing(false);
    }
  }

  async function moveTo(listingId: number, toCollectionId: number) {
    if (!Number.isFinite(cid) || toCollectionId === cid) return;
    try {
      await staysApi.moveWishlistItem(toCollectionId, listingId, cid);
      setItems((p) => p.filter((x) => x.id !== listingId));
      showToast(m.wishlist.moved, 'success');
      await reloadMeta();
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.wishlist.moveFailed, 'error');
    }
  }

  if (!user) {
    return (
      <div className="container page">
        <p>
          <Link to="/login">{m.nav.login}</Link>
        </p>
      </div>
    );
  }

  const otherLists = collections.filter((c) => c.id !== cid);

  return (
    <div className="container page zw-wishlist-collection">
      <button type="button" className="detail-back" onClick={() => nav('/wishlist')}>
        <span className="detail-back__icon" aria-hidden>
          <IconChevronLeft size={16} />
        </span>
        {m.detail.back}
      </button>

      <div className="zw-wishlist-collection__head">
        <h1>{title}</h1>
        <label className="zw-wishlist-share-toggle">
          <input
            type="checkbox"
            checked={isShared}
            disabled={sharing}
            onChange={(e) => void setShareable(e.target.checked)}
          />
          <span>{m.wishlist.makeShareable}</span>
        </label>
      </div>

      {isShared && shareUrl && (
        <p className="zw-wishlist-share-url muted">
          <a href={shareUrl} target="_blank" rel="noreferrer">
            {shareUrl}
          </a>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              void navigator.clipboard.writeText(shareUrl).then(() => {
                showToast(m.wishlist.shareCopied, 'success');
              });
            }}
          >
            {m.wishlist.copyLink}
          </button>
        </p>
      )}

      {items.length === 0 ? (
        <p className="muted" style={{ marginTop: 24 }}>
          {m.wishlist.collectionEmpty}
        </p>
      ) : (
        <div className="card-grid zw-wishlist-collection__grid">
          {items.map((l) => (
            <div key={l.id} className="zw-wishlist-item">
              <ListingCard listing={l} onToggleWishlist={toggleWishlist} attribution="wishlist" />
              {otherLists.length > 0 && (
                <div className="zw-wishlist-item__move">
                  <select
                    className="input zw-wishlist-item__select"
                    defaultValue=""
                    onChange={(e) => {
                      const to = Number(e.target.value);
                      e.target.value = '';
                      if (to) void moveTo(l.id, to);
                    }}
                    aria-label={m.wishlist.moveTo}
                  >
                    <option value="">{m.wishlist.moveTo}</option>
                    {otherLists.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {wishlistModal}
    </div>
  );
}
