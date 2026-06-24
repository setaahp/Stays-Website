import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { RoleSwitcher } from './RoleSwitcher';
import { NavFlyout } from './NavFlyout';
import { ProfileDropdown } from './ProfileDropdown';
import { en } from '../i18n/en';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';

function BecomeHostIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <path
        d="M4 11.5 12 5l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9V20.5H5.5A1.5 1.5 0 0 1 4 19v-7.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Header() {
  const { user, loading } = useAuth();
  const isHost = Boolean(user?.is_host);
  const [newHostRequests, setNewHostRequests] = useState(0);

  useEffect(() => {
    if (!user?.is_host) {
      setNewHostRequests(0);
      return;
    }
    const refresh = () => {
      staysApi
        .myNotifications({ type: 'booking_request', unread: true })
        .then((r) => setNewHostRequests(r.data?.length ?? 0))
        .catch(() => setNewHostRequests(0));
    };
    refresh();
    const timer = window.setInterval(refresh, 8_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener(STAYS_NOTIFICATIONS_CHANGED, refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(STAYS_NOTIFICATIONS_CHANGED, refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.is_host, user?.id]);

  return (
    <header className="site-header">
      <div className="site-header__demo">
        <div className="container site-header__demo-inner">
          <span className="site-header__demo-label">Demo</span>
          <RoleSwitcher />
          <span className="site-header__demo-hint muted">
            {user
              ? isHost
                ? 'Viewing as Host'
                : 'Viewing as Guest'
              : 'One-click guest / host'}
          </span>
        </div>
      </div>
      <div className="container site-header__inner">
        <Link to="/" className="site-logo">
          <span className="site-logo__mark">S</span>
          stays
        </Link>
        <nav className="site-nav" aria-label="Main">
          {user ? (
            <>
              {!isHost && (
                <Link to="/host/new-listing?demo=1" className="site-nav__become-host">
                  <BecomeHostIcon />
                  <span>{en.nav.becomeHost}</span>
                </Link>
              )}
              {isHost ? (
                <NavFlyout label={en.nav.roleHost} badge={newHostRequests > 0}>
                  <Link to="/host/listings" role="menuitem">
                    {en.nav.myListings}
                  </Link>
                  <Link to="/host/reservations" role="menuitem" className="site-nav__menu-link">
                    {en.nav.reservations}
                    {newHostRequests > 0 && (
                      <span
                        className="site-nav__dot"
                        aria-label={`${newHostRequests} new reservation requests`}
                      />
                    )}
                  </Link>
                  <Link to="/host/sessions" role="menuitem">
                    Session manager
                  </Link>
                  <Link to="/host/new-listing" role="menuitem">
                    {en.nav.listPlace}
                  </Link>
                </NavFlyout>
              ) : (
                <NavFlyout label={en.nav.roleGuest}>
                  <Link to="/trips" role="menuitem">
                    {en.nav.trips}
                  </Link>
                  <Link to="/wishlist" role="menuitem">
                    {en.nav.wishlists}
                  </Link>
                </NavFlyout>
              )}
              <ProfileDropdown />
            </>
          ) : (
            <div className="site-nav__auth">
              {!loading && (
                <>
                  <Link to="/login" className="site-nav__auth-link">
                    {en.nav.login}
                  </Link>
                  <Link to="/signup" className="btn btn-primary btn-sm">
                    {en.nav.signup}
                  </Link>
                </>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
