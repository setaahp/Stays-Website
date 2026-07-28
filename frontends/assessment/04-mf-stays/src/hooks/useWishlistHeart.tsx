import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { WishlistPickModal } from '../components/WishlistPickModal';
import { useToast } from '../components/Toast';
import { useI18n } from '../i18n/LocaleContext';

type Options = {
  /** When set, heart-off removes from this collection only (collection page). */
  collectionId?: number;
};

export function useWishlistHeart(
  onUpdated?: (listingId: number, wishlisted: boolean) => void,
  options?: Options,
) {
  const { user } = useAuth();
  const nav = useNavigate();
  const { showToast } = useToast();
  const { m } = useI18n();
  const [pickListingId, setPickListingId] = useState<number | null>(null);
  const collectionId = options?.collectionId;

  const toggleWishlist = useCallback(
    async (listingId: number, wishlisted: boolean) => {
      if (!user) {
        nav('/login');
        return;
      }
      if (wishlisted) {
        try {
          if (collectionId != null) {
            await staysApi.removeFromWishlistCollection(collectionId, listingId);
          } else {
            await staysApi.removeWishlist(listingId);
          }
          onUpdated?.(listingId, false);
          showToast(m.wishlist.removed, 'info');
        } catch (e) {
          showToast(e instanceof Error ? e.message : m.wishlist.removed, 'error');
        }
        return;
      }
      // Not yet in any collection (or re-add) → ensure default list exists, open multi-select popover
      try {
        await staysApi.wishlistCollections();
      } catch {
        /* popover will surface errors */
      }
      setPickListingId(listingId);
    },
    [user, nav, onUpdated, showToast, m.wishlist.removed, collectionId],
  );

  const wishlistModal =
    pickListingId != null ? (
      <WishlistPickModal
        listingId={pickListingId}
        open
        onClose={() => setPickListingId(null)}
        onSaved={() => {
          onUpdated?.(pickListingId, true);
          setPickListingId(null);
          showToast(m.wishlist.saved, 'success');
        }}
      />
    ) : null;

  return { toggleWishlist, wishlistModal };
}
