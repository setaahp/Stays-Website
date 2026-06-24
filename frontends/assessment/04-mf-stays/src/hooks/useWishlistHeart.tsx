import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { WishlistPickModal } from '../components/WishlistPickModal';

export function useWishlistHeart(onUpdated?: (listingId: number, wishlisted: boolean) => void) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [pickListingId, setPickListingId] = useState<number | null>(null);

  const toggleWishlist = useCallback(
    async (listingId: number, wishlisted: boolean) => {
      if (!user) {
        nav('/login');
        return;
      }
      if (wishlisted) {
        await staysApi.removeWishlist(listingId);
        onUpdated?.(listingId, false);
        return;
      }
      setPickListingId(listingId);
    },
    [user, nav, onUpdated],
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
        }}
      />
    ) : null;

  return { toggleWishlist, wishlistModal };
}
