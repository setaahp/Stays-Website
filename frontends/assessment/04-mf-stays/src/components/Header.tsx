import { useEffect, useState, type ComponentType } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { RoleSwitcher } from './RoleSwitcher';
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
  const { user, loading } = useAuth();
  const { m } = useI18n();
  const isHost = Boolean(user?.is_host);
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const offeringType = params.get('offering_type');
  const isHome = pathname === '/';
  const isSearchPage = pathname.startsWith('/search');
  const isListingDetail = pathname.startsWith('/listing/');
  const current = activeOffering(pathname, offeringType);

  const [pageScrolled, setPageScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setPageScrolled(window.scrollY > SCROLL_COLLAPSE_PX);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('sabat-listing-detail', isListingDetail);
    return () => document.body.classList.remove('sabat-listing-detail');
  }, [isListingDetail]);

  const showCompactSearch = !isHome || pageScrolled;
  const showOfferingTabs = isHome ? !pageScrolled : false;
  const showHeroSearch = isHome && !pageScrolled;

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
    pageScrolled ? 'zw-header--scrolled' : 'zw-header--top',
    isHome && !pageScrolled ? 'zw-header--home-expanded' : '',
    isListingDetail ? 'zw-header--listing' : '',
    isSearchPage ? 'zw-header--search' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <header className={headerClass}>
      <div className="zw-header__demo" role="region" aria-label={m.demo.label}>
        <div className="zw-header__demo-inner">
          <span className="zw-header__demo-label">{m.demo.label}</span>
          <RoleSwitcher />
          <span className="zw-header__demo-hint">
            {user ? (isHost ? m.demo.asHost : m.demo.asGuest) : m.demo.hint}
          </span>
        </div>
      </div>

      <div className="zw-header__bar">
        <Link to="/" className="zw-header__brand" aria-label={m.brand.name}>
          <SabatMark className="zw-header__mark" size={isListingDetail ? 40 : 56} />
        </Link>

        <div className="zw-header__center">
          {showOfferingTabs && (
            <nav className="zw-offer-tabs" aria-label={m.lang.title}>
              {offeringTabs.map((tab) => {
                const Icon = tab.Icon;
                const active = current === tab.id;
                return (
                  <Link
                    key={tab.id}
                    to={tab.to}
                    className={`zw-offer-tabs__item${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className="zw-offer-tabs__icon">
                      <Icon size={32} />
                    </span>
                    <span className="zw-offer-tabs__label">{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          {showCompactSearch && (
            <div className="zw-header__search-row is-visible">
              <div className="zw-header__search">
                <SearchBar
                  compact
                  stuck
                  syncUrl={isSearchPage}
                  pageScrolled={pageScrolled}
                />
              </div>
            </div>
          )}
        </div>

        <div className="zw-header__actions">
          {!loading && (
            <Link
              to={isHost ? '/host/listings' : '/host/new-listing?demo=1'}
              className="zw-header__host-link"
            >
              {isHost ? m.nav.myListings : m.nav.becomeHost}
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

      {showHeroSearch && (
        <div className="zw-header__hero-search">
          <SearchBar large pageScrolled={pageScrolled} />
        </div>
      )}
    </header>
  );
}
