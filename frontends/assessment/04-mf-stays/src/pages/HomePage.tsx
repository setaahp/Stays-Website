import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type Listing } from '../api/client';
import { ListingRow } from '../components/ListingRow';
import { Footer } from '../components/Footer';
import { useWishlistHeart } from '../hooks/useWishlistHeart';
import { buildHomeSections } from '../utils/homeSections';
import { loadRecentListingIds } from '../utils/recentListings';
import { useI18n } from '../i18n/LocaleContext';
import { useReveal } from '../hooks/useReveal';

const DESTINATIONS = [
  {
    city: 'اصفهان',
    label: 'اصفهان',
    hint: 'فرهنگ و خانه‌های آجری',
    image: 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?auto=format&fit=crop&w=200&q=80',
  },
  {
    city: 'یزد',
    label: 'یزد',
    hint: 'کویر و معماری بومی',
    image: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=200&q=80',
  },
  {
    city: 'شیراز',
    label: 'شیراز',
    hint: 'باغ و عطر بهار',
    image: 'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=200&q=80',
  },
  {
    city: 'ماسوله',
    label: 'ماسوله',
    hint: 'شمال و خانه‌های پلکانی',
    image: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=200&q=80',
  },
];

/**
 * Airbnb home structure:
 * Header (logo + offering tabs + large search)
 * → Discovery rails
 * → Inspiration
 * → Footer
 */
export function HomePage() {
  const { m } = useI18n();
  const [listings, setListings] = useState<Listing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [recentIds, setRecentIds] = useState<number[]>([]);
  const inspireRef = useReveal<HTMLElement>();

  const { toggleWishlist, wishlistModal } = useWishlistHeart((id, wishlisted) => {
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, is_wishlisted: wishlisted } : l)));
  });

  useEffect(() => {
    setRecentIds(loadRecentListingIds());
    setLoading(true);
    staysApi
      .searchListings({ guests: '1' })
      .then((r) => setListings(r.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const sections = buildHomeSections(listings, recentIds);
  const skeletonSections = [
    { id: 'sk-popular', title: 'محبوب‌ترین اقامتگاه‌ها', subtitle: 'انتخاب کاربران در این هفته' },
    { id: 'sk-new', title: 'اقامتگاه‌های جدید', subtitle: 'تازه‌های این ماه روی ساباط' },
    { id: 'sk-near', title: 'نزدیک شما', subtitle: 'پیشنهادهایی اطراف شما' },
    { id: 'sk-special', title: 'پیشنهادهای ویژه', subtitle: 'رزرو آنی و اقامتگاه‌های منتخب' },
  ];

  return (
    <div className="zw-home">

      <main className="zw-home__main" id="explore">
        {error && <p className="error">{error}</p>}

        <div className="zw-home__rails">
          {loading &&
            skeletonSections.map((s) => (
              <ListingRow
                key={s.id}
                title={s.title}
                subtitle={s.subtitle}
                listings={[]}
                loading
                skeletonCount={6}
              />
            ))}

          {!loading &&
            sections.map((section) => (
              <ListingRow
                key={section.id}
                title={section.title}
                subtitle={section.subtitle}
                listings={section.listings}
                href={section.href ?? '/search?offering_type=home'}
                showAllLabel="مشاهده همه"
                onToggleWishlist={toggleWishlist}
                staticPhoto
              />
            ))}
        </div>

        <section className="zw-inspire zw-reveal" ref={inspireRef} aria-label={m.home.popularDestinations}>
          <div className="zw-inspire__head">
            <div>
              <h2 className="zw-inspire__title">{m.home.popularDestinations}</h2>
              <p className="zw-inspire__sub">{m.home.popularDestinationsSub}</p>
            </div>
            <Link to="/search" className="listing-row__show-all">
              مشاهده همه
            </Link>
          </div>
          <div className="zw-inspire__grid">
            {DESTINATIONS.map((d) => (
              <Link
                key={d.city}
                to={`/search?city=${encodeURIComponent(d.city)}`}
                className="zw-inspire__card"
              >
                <img src={d.image} alt="" loading="lazy" />
                <div>
                  <strong>{d.label}</strong>
                  <span>{d.hint}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
      {wishlistModal}
    </div>
  );
}
