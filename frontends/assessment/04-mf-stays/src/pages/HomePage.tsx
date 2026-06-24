import { useEffect, useRef, useState } from 'react';
import { staysApi, type Listing } from '../api/client';
import { SearchBar } from '../components/SearchBar';
import { ListingRow } from '../components/ListingRow';
import { useWishlistHeart } from '../hooks/useWishlistHeart';
import { buildHomeSections } from '../utils/homeSections';
import { loadRecentListingIds } from '../utils/recentListings';

export function HomePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [searchStuck, setSearchStuck] = useState(false);
  const [recentIds, setRecentIds] = useState<number[]>([]);
  const searchAnchorRef = useRef<HTMLDivElement>(null);

  const { toggleWishlist, wishlistModal } = useWishlistHeart((id, wishlisted) => {
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, is_wishlisted: wishlisted } : l)));
  });

  useEffect(() => {
    setRecentIds(loadRecentListingIds());
    staysApi
      .searchListings({ guests: '1' })
      .then((r) => setListings(r.data))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const anchor = searchAnchorRef.current;
      if (!anchor) return;
      setSearchStuck(anchor.getBoundingClientRect().top < 88);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="page">
      <div className="container">
        <section className="hero">
          <h1>Find your next stay</h1>
          <p>Unique homes and experiences — with clear addresses and live availability</p>
          <div ref={searchAnchorRef} className="hero__search-anchor" aria-hidden />
          <div className={`hero__search-sticky${searchStuck ? ' is-stuck' : ''}`}>
            <div className="hero__search">
              <SearchBar compact={searchStuck} stuck={searchStuck} />
            </div>
          </div>
          {searchStuck && <div className="hero__search-spacer" aria-hidden />}
        </section>
        {error && <p className="error">{error}</p>}
        <div className="home-sections">
          {buildHomeSections(listings, recentIds).map((section) => (
            <ListingRow
              key={section.id}
              title={section.title}
              subtitle={section.subtitle}
              listings={section.listings}
              onToggleWishlist={toggleWishlist}
            />
          ))}
        </div>
      </div>
      {wishlistModal}
    </div>
  );
}
