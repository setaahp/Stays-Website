import { useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { RoleSwitcher } from './RoleSwitcher';
import { isDemoChromeEnabled } from '../config/launchScope';
import { ModeSwitchLink } from './ModeSwitchLink';
import { ProfileDropdown } from './ProfileDropdown';
import { GuestMenu } from './GuestMenu';
import { LanguageMenu } from './LanguageMenu';
import { SearchBar } from './SearchBar';
import { SearchQuickFilters } from './SearchQuickFilters';
import { SabatMark } from './SabatLogo';
import { HeaderInboxLinks } from './HeaderInboxLinks';
import { IconExperiences, IconGrid, IconHome, IconServices } from './icons/SabatIcons';

type OfferingId = 'all' | 'home' | 'experience' | 'service';

const SCROLL_COLLAPSE_PX = 100;
const TABS_FADE_END_PX = 60;
const PORTAL_COMPACT_PX = 80;
/** Swap to collapsed summary before maxWidth bottoms out at pill width. */
const LABELS_COMPACT_PX = 90;
const HOME_SEARCH_HERO_MAX_W = 850;
const HOME_SEARCH_PILL_MAX_W = 420;
const HOME_SEARCH_PILL_SCALE = 0.85;
/** Fallback lift (px) before bar height is measured — approx expanded bar height. */
const PORTAL_HERO_Y_FALLBACK = 80;
const PORTAL_SPACER_FALLBACK = 88;

function activeOffering(pathname: string, offeringType: string | null): OfferingId {
  if (pathname === '/') return 'all';
  if (offeringType === 'experience') return 'experience';
  if (offeringType === 'service') return 'service';
  if (pathname.startsWith('/search')) return 'home';
  return 'all';
}

/**
 * Product chrome: Logo · All/Homes/Experiences/Services · Become a host + language + menu
 */
export function Header() {
  const { user, loading, isHostMode } = useAuth();
  const { m } = useI18n();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const offeringType = params.get('offering_type');
  const isHome = pathname === '/';
  const isSearchPage = pathname.startsWith('/search');
  const isListingDetail = pathname.startsWith('/listing/');
  const current = activeOffering(pathname, offeringType);

  const headerRef = useRef<HTMLElement>(null);
  const [portalHeroY, setPortalHeroY] = useState(PORTAL_HERO_Y_FALLBACK);
  const [portalSpacerMax, setPortalSpacerMax] = useState(PORTAL_SPACER_FALLBACK);

  const { scrollY } = useScroll();
  const homeSearchScale = useTransform(scrollY, [0, SCROLL_COLLAPSE_PX], [1, HOME_SEARCH_PILL_SCALE]);
  const homeSearchMaxWidth = useTransform(
    scrollY,
    [0, SCROLL_COLLAPSE_PX],
    [HOME_SEARCH_HERO_MAX_W, HOME_SEARCH_PILL_MAX_W],
  );
  const offeringTabsOpacity = useTransform(scrollY, [0, TABS_FADE_END_PX], [1, 0]);
  /** Scroll-linked portal lift — same clock as scale/maxWidth (no layoutId FLIP). */
  const portalY = useTransform(
    scrollY,
    [0, PORTAL_COMPACT_PX, SCROLL_COLLAPSE_PX],
    [portalHeroY, portalHeroY, 0],
  );
  const portalSpacerH = useTransform(
    scrollY,
    [0, PORTAL_COMPACT_PX, SCROLL_COLLAPSE_PX],
    [portalSpacerMax, portalSpacerMax, 0],
  );

  const [portalCompact, setPortalCompact] = useState(
    () => typeof window !== 'undefined' && window.scrollY > PORTAL_COMPACT_PX,
  );
  const [labelsCompact, setLabelsCompact] = useState(
    () => typeof window !== 'undefined' && window.scrollY > LABELS_COMPACT_PX,
  );
  const [offeringTabsInteractive, setOfferingTabsInteractive] = useState(
    () => typeof window === 'undefined' || window.scrollY <= TABS_FADE_END_PX,
  );

  useMotionValueEvent(scrollY, 'change', (y) => {
    const nextPortal = y > PORTAL_COMPACT_PX;
    const nextLabels = y > LABELS_COMPACT_PX;
    const nextTabsInteractive = y <= TABS_FADE_END_PX;
    setPortalCompact((prev) => (prev === nextPortal ? prev : nextPortal));
    setLabelsCompact((prev) => (prev === nextLabels ? prev : nextLabels));
    setOfferingTabsInteractive((prev) => (prev === nextTabsInteractive ? prev : nextTabsInteractive));
  });

  useLayoutEffect(() => {
    document.body.classList.toggle('sabat-listing-detail', isListingDetail);
    return () => document.body.classList.remove('sabat-listing-detail');
  }, [isListingDetail]);

  useLayoutEffect(() => {
    if (!isHome) return;
    const header = headerRef.current;
    if (!header) return;

    const measure = () => {
      const bar = header.querySelector('.zw-header__bar');
      if (!(bar instanceof HTMLElement)) return;
      // Portal anchors at demo-h (top of bar). Hero sits just below the bar.
      const y = Math.max(bar.offsetHeight - 8, 48);
      setPortalHeroY(y);
      setPortalSpacerMax(Math.round(y * 0.35 + 72));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(header);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isHome]);

  /** Guest discovery chrome only — host mode uses HostNav instead. */
  const guestChrome = !isHostMode;
  const showCompactSearch = guestChrome && (!isHome || labelsCompact);
  const homeSearchLabelsCompact = isHome && labelsCompact && guestChrome;
  const showHomeDiscovery = isHome && guestChrome;

  const offeringTabs: Array<{
    id: OfferingId;
    label: string;
    to: string;
    Icon: ComponentType<{ size?: number; className?: string }>;
  }> = [
    { id: 'all', label: m.allTab, to: '/', Icon: IconGrid },
    { id: 'home', label: m.nav.destinations, to: '/search?offering_type=home', Icon: IconHome },
    {
      id: 'experience',
      label: m.nav.experiences,
      to: '/search?offering_type=experience',
      Icon: IconExperiences,
    },
    { id: 'service', label: m.nav.services, to: '/search?offering_type=service', Icon: IconServices },
  ];

  const headerClass = [
    'zw-header',
    labelsCompact ? 'zw-header--scrolled' : 'zw-header--top',
    showHomeDiscovery && !portalCompact ? 'zw-header--home-expanded' : '',
    showHomeDiscovery ? 'zw-header--home' : '',
    isHostMode ? 'zw-header--host-mode' : '',
    isListingDetail ? 'zw-header--listing' : '',
    isSearchPage && guestChrome ? 'zw-header--search' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <header ref={headerRef} className={headerClass}>
      {isDemoChromeEnabled() && (
      <div className="zw-header__demo" role="region" aria-label={m.demo.label}>
        <div className="zw-header__demo-inner">
          <span className="zw-header__demo-label">{m.demo.label}</span>
          <RoleSwitcher />
          <span className="zw-header__demo-hint">
            {user ? (isHostMode ? m.demo.asHost : m.demo.asGuest) : m.demo.hint}
          </span>
        </div>
      </div>
      )}

      <div className="zw-header__bar">
        <Link
          to={isHostMode ? '/host/today' : '/'}
          className="zw-header__brand"
          aria-label={m.brand.name}
        >
          <SabatMark className="zw-header__mark" size={32} />
        </Link>

        <div className={`zw-header__center${showHomeDiscovery ? ' zw-header__center--home' : ''}`}>
          {showHomeDiscovery && (
            <motion.nav
              className="zw-offer-tabs zw-offer-tabs--home"
              aria-label={m.lang.title}
              style={{
                opacity: offeringTabsOpacity,
                pointerEvents: offeringTabsInteractive ? 'auto' : 'none',
              }}
            >
              {offeringTabs.map((tab) => {
                const Icon = tab.Icon;
                const active = current === tab.id;
                return (
                  <Link
                    key={tab.id}
                    to={tab.to}
                    className={`zw-offer-tabs__item${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    tabIndex={offeringTabsInteractive ? 0 : -1}
                  >
                    <span className="zw-offer-tabs__icon">
                      <Icon size={36} />
                    </span>
                    <span className="zw-offer-tabs__label">{tab.label}</span>
                  </Link>
                );
              })}
            </motion.nav>
          )}

          {!isHome && showCompactSearch && (
            <div className="zw-header__search-row is-visible">
              <div className="zw-header__search">
                <SearchBar compact stuck syncUrl={isSearchPage} pageScrolled={labelsCompact} />
              </div>
            </div>
          )}
        </div>

        <div className="zw-header__actions">
          {!loading && user && <ModeSwitchLink />}
          {!loading && !user && (
            <Link to="/host/become" className="zw-header__host-link">
              {m.nav.becomeHost}
            </Link>
          )}
          <LanguageMenu />
          <HeaderInboxLinks />
          {!loading && user && <ProfileDropdown />}
          {!loading && !user && <GuestMenu />}
        </div>
      </div>

      {isSearchPage && showCompactSearch && (
        <div className="zw-header__search-filters">
          <SearchQuickFilters />
        </div>
      )}

      {showHomeDiscovery && (
        <>
          <motion.div
            className="zw-header__search-portal-spacer"
            style={{ height: portalSpacerH }}
            aria-hidden
          />
          <motion.div
            className="zw-header__search-portal zw-header__search-portal--scroll"
            style={{ y: portalY }}
          >
            <div className="zw-header__hero-search-inner">
              <SearchBar
                scrollLinkedMorph
                scrollScale={homeSearchScale}
                scrollMaxWidth={homeSearchMaxWidth}
                compact={homeSearchLabelsCompact}
                large={!homeSearchLabelsCompact}
                stuck={homeSearchLabelsCompact}
                pageScrolled={homeSearchLabelsCompact}
              />
            </div>
          </motion.div>
        </>
      )}
    </header>
  );
}
