import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RoleSwitcher } from './RoleSwitcher';
import { NavFlyout } from './NavFlyout';
import { ProfileDropdown } from './ProfileDropdown';
import { HostMenu } from './HostMenu';
import { SearchBar } from './SearchBar';
import { SabatLogo } from './SabatLogo';
import { IconHome } from './icons/SabatIcons';
import { fa } from '../i18n/fa';

export function Header() {
  const { user, loading } = useAuth();
  const isHost = Boolean(user?.is_host);
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const showHeaderSearch =
    isHome ||
    pathname.startsWith('/search') ||
    pathname.startsWith('/listing') ||
    pathname.startsWith('/wishlist');
  const [homeScrolled, setHomeScrolled] = useState(false);
  const [pageScrolled, setPageScrolled] = useState(false);

  useEffect(() => {
    if (!isHome) {
      setHomeScrolled(false);
      return;
    }
    const onHomeScroll = (e: Event) => {
      const detail = (e as CustomEvent<{ scrolled: boolean }>).detail;
      setHomeScrolled(Boolean(detail?.scrolled));
    };
    window.addEventListener('sabat:home-scroll', onHomeScroll);
    setHomeScrolled(document.documentElement.dataset.sabatHomeScroll === '1');
    return () => window.removeEventListener('sabat:home-scroll', onHomeScroll);
  }, [isHome]);

  useEffect(() => {
    const onScroll = () => setPageScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const headerClass = [
    'site-header',
    isHome ? 'site-header--home-hero' : '',
    isHome && homeScrolled ? 'is-visible is-scrolled' : '',
    !isHome && pageScrolled ? 'is-scrolled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  // On home first screen the landing nav lives inside the hero
  if (isHome && !homeScrolled) {
    return (
      <header className="site-header site-header--home-demo-only">
        <div className="site-header__demo">
          <div className="container site-header__demo-inner">
            <span className="site-header__demo-label">{fa.demo.label}</span>
            <RoleSwitcher />
            <span className="site-header__demo-hint muted">
              {user ? (isHost ? fa.demo.asHost : fa.demo.asGuest) : fa.demo.hint}
            </span>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className={headerClass}>
      <div className="site-header__demo">
        <div className="container site-header__demo-inner">
          <span className="site-header__demo-label">{fa.demo.label}</span>
          <RoleSwitcher />
          <span className="site-header__demo-hint muted">
            {user ? (isHost ? fa.demo.asHost : fa.demo.asGuest) : fa.demo.hint}
          </span>
        </div>
      </div>
      <div className="container site-header__inner">
        <div className="site-header__account">
          {!loading && user && <ProfileDropdown />}
          {!loading && !user && (
            <div className="site-nav__auth">
              <Link to="/login" className="site-nav__auth-link">
                {fa.nav.login}
              </Link>
              <Link to="/signup" className="btn btn-primary btn-sm">
                {fa.nav.signup}
              </Link>
            </div>
          )}
        </div>

        <SabatLogo variant="full" className="site-logo--desktop" />
        <SabatLogo variant="mark" className="site-logo--compact" />

        {showHeaderSearch && (
          <div
            className={`site-header__search${
              isHome ? (homeScrolled ? ' is-visible' : '') : ' is-visible'
            }`}
          >
            {(isHome ? homeScrolled : true) && <SearchBar compact stuck />}
          </div>
        )}

        <nav className="site-nav" aria-label="منوی اصلی">
          {user && (
            <>
              {!isHost && (
                <Link to="/host/new-listing?demo=1" className="site-nav__become-host">
                  <IconHome size={18} />
                  <span>{fa.nav.becomeHost}</span>
                </Link>
              )}
              {isHost ? (
                <HostMenu />
              ) : (
                <NavFlyout label={fa.nav.roleGuest}>
                  <Link to="/trips" role="menuitem">
                    {fa.nav.trips}
                  </Link>
                  <Link to="/wishlist" role="menuitem">
                    {fa.nav.wishlists}
                  </Link>
                </NavFlyout>
              )}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
