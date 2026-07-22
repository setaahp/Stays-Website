import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SabatWordmark } from './SabatLogo';
import { ProfileDropdown } from './ProfileDropdown';
import { HostMenu } from './HostMenu';
import { NavFlyout } from './NavFlyout';
import { IconSearch } from './icons/SabatIcons';
import { fa } from '../i18n/fa';

const FEATURES = [
  { label: 'اقامتگاه‌های منتخب', icon: 'home' as const },
  { label: 'قیمت‌های منصفانه', icon: 'tag' as const },
  { label: 'تجربه‌های محلی', icon: 'jar' as const },
  { label: 'پشتیبانی ۲۴ ساعته', icon: 'support' as const },
];

const NAV_LINKS = [
  { to: '/search?offering_type=home', label: 'اقامتگاه‌ها' },
  { to: '/search?offering_type=experience', label: 'تجربه‌ها' },
  { to: '/search?offering_type=service', label: 'سرویس‌ها' },
  { to: '/help', label: 'درباره ما' },
  { to: '/help', label: 'تماس با ما' },
];

function FeatureIcon({ kind }: { kind: (typeof FEATURES)[number]['icon'] }) {
  const p = {
    viewBox: '0 0 24 24',
    width: 20,
    height: 20,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (kind === 'home') {
    return (
      <svg {...p}>
        <path d="M4 11.5 12 5l8 6.5" />
        <path d="M7 10.8V19h10v-8.2" />
        <path d="M10 19v-5h4v5" />
      </svg>
    );
  }
  if (kind === 'tag') {
    return (
      <svg {...p}>
        <path d="M3 12.5V5.8A1.8 1.8 0 0 1 4.8 4H11l9 9-6.2 6.2a2 2 0 0 1-2.8 0L3 12.5z" />
        <circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (kind === 'jar') {
    return (
      <svg {...p}>
        <path d="M9 4h6" />
        <path d="M10 4v2.2c0 .6-.2 1.1-.5 1.5L8 10v8.5A1.5 1.5 0 0 0 9.5 20h5a1.5 1.5 0 0 0 1.5-1.5V10l-1.5-2.3c-.3-.4-.5-.9-.5-1.5V4" />
        <path d="M9 13h6" />
      </svg>
    );
  }
  return (
    <svg {...p}>
      <path d="M4.5 14.5v-1A7.5 7.5 0 0 1 12 6a7.5 7.5 0 0 1 7.5 7.5v1" />
      <path d="M4.5 14.5h2.8A1.7 1.7 0 0 1 9 16.2v1.6A1.7 1.7 0 0 1 7.3 19.5H6.2A1.7 1.7 0 0 1 4.5 17.8v-3.3z" />
      <path d="M19.5 14.5h-2.8A1.7 1.7 0 0 0 15 16.2v1.6a1.7 1.7 0 0 0 1.7 1.7h1.1a1.7 1.7 0 0 0 1.7-1.7v-3.3z" />
    </svg>
  );
}

export function SabatLandingNav() {
  const { user, loading } = useAuth();
  const isHost = Boolean(user?.is_host);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('sabat-nav-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('sabat-nav-open');
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className={`sabat-landing-nav${menuOpen ? ' is-open' : ''}`}>
      <div className="sabat-landing-nav__inner">
        <div className="sabat-landing-nav__account">
          {!loading && user && <ProfileDropdown />}
          {!loading && !user && (
            <Link to="/login" className="sabat-landing-nav__login">
              {fa.nav.login} / ثبت‌نام
            </Link>
          )}
        </div>

        <nav className="sabat-landing-nav__links" aria-label="منوی اصلی">
          {NAV_LINKS.map((item) => (
            <Link key={`${item.to}-${item.label}`} to={item.to}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sabat-landing-nav__actions">
          {!loading && isHost && <HostMenu />}
          {!loading && user && !isHost && (
            <>
              <Link to="/host/new-listing?demo=1" className="btn btn-primary sabat-landing-nav__host">
                {fa.nav.becomeHost}
              </Link>
              <NavFlyout label={fa.nav.roleGuest}>
                <Link to="/trips" role="menuitem">
                  {fa.nav.trips}
                </Link>
                <Link to="/wishlist" role="menuitem">
                  {fa.nav.wishlists}
                </Link>
              </NavFlyout>
            </>
          )}
          {!loading && !user && (
            <Link to="/host/new-listing?demo=1" className="btn btn-primary sabat-landing-nav__host">
              {fa.nav.becomeHost}
            </Link>
          )}
          <button
            type="button"
            className="sabat-landing-nav__menu"
            aria-label={menuOpen ? 'بستن منو' : 'باز کردن منو'}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>

      <div className="sabat-landing-nav__backdrop" hidden={!menuOpen} onClick={closeMenu} aria-hidden />
      <div
        id={menuId}
        ref={panelRef}
        className="sabat-landing-nav__panel"
        hidden={!menuOpen}
        role="dialog"
        aria-modal="true"
        aria-label="منوی سایت"
      >
        <nav className="sabat-landing-nav__panel-links">
          {NAV_LINKS.map((item) => (
            <Link key={`m-${item.to}-${item.label}`} to={item.to} onClick={closeMenu}>
              {item.label}
            </Link>
          ))}
          {!loading && isHost && (
            <>
              <Link to="/host/reservations" onClick={closeMenu}>
                {fa.nav.hostNotifications}
              </Link>
              <Link to="/host/listings" onClick={closeMenu}>
                {fa.nav.myListings}
              </Link>
              <Link to="/host/new-listing?demo=1" onClick={closeMenu}>
                {fa.nav.newHome}
              </Link>
              <Link to="/host/new-listing?demo=1" onClick={closeMenu}>
                {fa.nav.newExperience}
              </Link>
              <Link to="/host/new-listing?demo=1" onClick={closeMenu}>
                {fa.nav.newService}
              </Link>
            </>
          )}
          {!loading && user && !isHost && (
            <>
              <Link to="/trips" onClick={closeMenu}>
                {fa.nav.trips}
              </Link>
              <Link to="/wishlist" onClick={closeMenu}>
                {fa.nav.wishlists}
              </Link>
              <Link to="/host/new-listing?demo=1" onClick={closeMenu}>
                {fa.nav.becomeHost}
              </Link>
            </>
          )}
          {!loading && !user && (
            <>
              <Link to="/host/new-listing?demo=1" onClick={closeMenu}>
                {fa.nav.becomeHost}
              </Link>
              <Link to="/login" onClick={closeMenu}>
                {fa.nav.login} / ثبت‌نام
              </Link>
            </>
          )}
          {!loading && user && (
            <Link to="/profile" onClick={closeMenu}>
              {fa.nav.profile}
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}

export function SabatHero() {
  const nav = useNavigate();
  const [entered, setEntered] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const startJourney = () => {
    document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = new URLSearchParams();
    if (query.trim()) q.set('city', query.trim());
    q.set('guests', '1');
    q.set('offering_type', 'home');
    nav(`/search?${q.toString()}`);
  };

  return (
    <section className={`sabat-landing${entered ? ' is-entered' : ''}`} aria-label="شروع سفر">
      <SabatLandingNav />

      <div className="sabat-landing__grid">
        <div className="sabat-landing__copy">
          <div className="sabat-landing__brand sabat-landing__stage sabat-landing__stage--logo">
            <h1 className="visually-hidden">{fa.brand.name}</h1>
            <SabatWordmark className="sabat-landing__logo" size={128} />
          </div>

          <p className="sabat-landing__tagline sabat-landing__stage sabat-landing__stage--tagline">
            {fa.brand.tagline}
          </p>

          <div className="sabat-landing__divider sabat-landing__stage sabat-landing__stage--divider" aria-hidden>
            <span />
            <i />
            <span />
          </div>

          <p className="sabat-landing__lead sabat-landing__stage sabat-landing__stage--lead">
            با ساباط، اقامتگاه‌های خاص و تجربه‌های محلی را در دل طبیعت و فرهنگ ایران کشف کنید.
          </p>

          <div className="sabat-landing__stage sabat-landing__stage--cta">
            <button type="button" className="btn btn-primary sabat-landing__cta" onClick={startJourney}>
              شروع سفر
            </button>
          </div>

          <form
            className="sabat-landing__search sabat-landing__stage sabat-landing__stage--search"
            onSubmit={submit}
          >
            <button type="submit" className="sabat-landing__search-btn">
              جستجو
            </button>
            <div className="sabat-landing__search-field">
              <IconSearch size={18} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="امروز دلت کجا می‌خواهد برود؟"
                aria-label="جستجوی مقصد"
              />
            </div>
          </form>

          <ul className="sabat-landing__features sabat-landing__stage sabat-landing__stage--features">
            {FEATURES.map((f) => (
              <li key={f.label}>
                <span className="sabat-landing__feature-icon">
                  <FeatureIcon kind={f.icon} />
                </span>
                <span>{f.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <a href="#explore" className="sabat-landing__scroll">
        <span>پایین برو</span>
        <span aria-hidden>⌄</span>
      </a>
    </section>
  );
}
