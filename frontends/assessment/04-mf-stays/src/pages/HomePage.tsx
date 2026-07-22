import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type Listing } from '../api/client';
import { ListingRow } from '../components/ListingRow';
import { SabatHero } from '../components/SabatHero';
import { Footer } from '../components/Footer';
import {
  IconArch,
  IconLeaf,
  IconNature,
  IconSun,
} from '../components/icons/SabatIcons';
import { useWishlistHeart } from '../hooks/useWishlistHeart';
import { useReveal } from '../hooks/useReveal';
import { buildHomeSections } from '../utils/homeSections';
import { loadRecentListingIds } from '../utils/recentListings';
import { fa } from '../i18n/fa';

const DESTINATIONS = [
  {
    city: 'اصفهان',
    label: 'اصفهان',
    hint: 'نقش جهان و خانه‌های آجری',
    image: 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?auto=format&fit=crop&w=900&q=80',
  },
  {
    city: 'یزد',
    label: 'یزد',
    hint: 'بادگیر و سکوت کویر',
    image: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80',
  },
  {
    city: 'شیراز',
    label: 'شیراز',
    hint: 'عطر بهارنارنج',
    image: 'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=900&q=80',
  },
  {
    city: 'ماسوله',
    label: 'ماسوله',
    hint: 'خانه‌های پلکانی گیلان',
    image: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
  },
];

const REVIEWS = [
  {
    quote: 'حس کردم تو سایهٔ یک ساباط قدیمی نشسته‌ام؛ آرام، امن، و خودمونی.',
    who: 'مریم',
    place: 'اقامت در یزد',
  },
  {
    quote: 'رزرو بدون استرس بود. از اولین پیام تا کلید، همه‌چیز نرم و انسانی پیش رفت.',
    who: 'آرش',
    place: 'تجربهٔ محلی در اصفهان',
  },
  {
    quote: 'اینجا شبیه بقیهٔ سایت‌ها نیست. انگار کسی برات مسیر سفر را با حوصله چیده.',
    who: 'سارا',
    place: 'خانهٔ جنگلی در شمال',
  },
];

function RevealSection({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useReveal<HTMLElement>();
  return (
    <section ref={ref} className={`sabat-section reveal ${className}`.trim()}>
      {children}
    </section>
  );
}

export function HomePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [recentIds, setRecentIds] = useState<number[]>([]);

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
      const next = window.scrollY > window.innerHeight * 0.72;
      setScrolled(next);
      document.body.classList.toggle('sabat-home-top', !next);
      document.documentElement.dataset.sabatHomeScroll = next ? '1' : '0';
      window.dispatchEvent(new CustomEvent('sabat:home-scroll', { detail: { scrolled: next } }));
    };
    document.body.classList.add('sabat-home-top');
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.body.classList.remove('sabat-home-top');
      delete document.documentElement.dataset.sabatHomeScroll;
    };
  }, []);

  const sections = buildHomeSections(listings, recentIds);
  const homes = sections.filter((s) => s.id === 'homes' || s.id === 'isfahan' || s.id === 'flexible');
  const experiences = sections.filter((s) => s.id === 'popular-offerings');
  const rest = sections.filter(
    (s) => !['homes', 'isfahan', 'flexible', 'popular-offerings'].includes(s.id),
  );

  return (
    <div className={`sabat-home${scrolled ? ' is-scrolled' : ''}`}>
      <SabatHero />

      <div className="container" id="explore">
        {error && <p className="error">{error}</p>}

        <RevealSection className="sabat-section--glass">
          <div className="sabat-section__head">
            <span className="sabat-section__eyebrow">
              <IconSun size={18} /> {fa.home.popularDestinations}
            </span>
            <h2 className="sabat-section__title">{fa.home.popularDestinations}</h2>
            <p className="sabat-section__sub">{fa.home.popularDestinationsSub}</p>
          </div>
          <div className="dest-grid">
            {DESTINATIONS.map((d) => (
              <Link key={d.city} to={`/search?city=${encodeURIComponent(d.city)}`} className="dest-card">
                <img src={d.image} alt="" loading="lazy" />
                <div className="dest-card__meta">
                  <h3>{d.label}</h3>
                  <p>{d.hint}</p>
                </div>
              </Link>
            ))}
          </div>
        </RevealSection>

        {[...homes, ...rest].map((section) => (
          <RevealSection key={section.id} className="sabat-section--glass">
            <ListingRow
              title={section.title}
              subtitle={section.subtitle}
              listings={section.listings}
              onToggleWishlist={toggleWishlist}
            />
          </RevealSection>
        ))}

        {experiences.map((section) => (
          <RevealSection key={section.id} className="sabat-section--glass">
            <ListingRow
              title={section.title}
              subtitle={section.subtitle}
              listings={section.listings}
              onToggleWishlist={toggleWishlist}
            />
          </RevealSection>
        ))}

        <RevealSection className="sabat-section--olive">
          <div className="sabat-section__head">
            <span className="sabat-section__eyebrow">
              <IconNature size={18} /> {fa.home.whyTitle}
            </span>
            <h2 className="sabat-section__title">{fa.home.whyTitle}</h2>
            <p className="sabat-section__sub">{fa.home.whySub}</p>
          </div>
          <div className="why-grid">
            <article className="why-card">
              <div className="why-card__icon">
                <IconArch size={48} />
              </div>
              <h3>{fa.home.whyShade}</h3>
              <p>{fa.home.whyShadeBody}</p>
            </article>
            <article className="why-card">
              <div className="why-card__icon">
                <IconSun size={48} />
              </div>
              <h3>{fa.home.whyTrust}</h3>
              <p>{fa.home.whyTrustBody}</p>
            </article>
            <article className="why-card">
              <div className="why-card__icon">
                <IconLeaf size={48} />
              </div>
              <h3>{fa.home.whyNature}</h3>
              <p>{fa.home.whyNatureBody}</p>
            </article>
          </div>
        </RevealSection>

        <RevealSection className="sabat-host-cta-wrap">
          <div className="sabat-host-cta">
            <div className="sabat-host-cta__copy">
              <h2 className="sabat-host-cta__title">{fa.home.hostTitle}</h2>
              <p className="sabat-host-cta__sub">{fa.home.hostSub}</p>
            </div>
            <Link to="/host/new-listing?demo=1" className="btn btn-primary sabat-host-cta__btn">
              {fa.home.hostCta}
            </Link>
          </div>
        </RevealSection>

        <RevealSection className="sabat-section--glass">
          <div className="sabat-section__head">
            <h2 className="sabat-section__title">{fa.home.reviewsTitle}</h2>
            <p className="sabat-section__sub">{fa.home.reviewsSub}</p>
          </div>
          <div className="review-rail">
            {REVIEWS.map((r) => (
              <article key={r.who} className="review-card">
                <p className="review-card__quote">«{r.quote}»</p>
                <div className="review-card__who">
                  <strong>{r.who}</strong>
                  <span className="muted">{r.place}</span>
                </div>
              </article>
            ))}
          </div>
        </RevealSection>
      </div>

      <Footer />
      {wishlistModal}
    </div>
  );
}
