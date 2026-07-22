import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { fa } from '../i18n/fa';
import { NavFlyout } from './NavFlyout';

/**
 * Host nav — same soft expanding pill as the guest menu.
 */
export function HostMenu() {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user?.is_host) {
      setUnread(0);
      return;
    }
    const refresh = () => {
      staysApi
        .myNotifications({ type: 'booking_request', unread: true })
        .then((r) => setUnread(r.data?.length ?? 0))
        .catch(() => setUnread(0));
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

  if (!user?.is_host) return null;

  return (
    <NavFlyout label={fa.nav.roleHost} badge={unread > 0}>
      <Link to="/host/reservations" role="menuitem" className="site-nav__menu-link">
        {fa.nav.hostNotifications}
        {unread > 0 && (
          <span className="site-nav__dot" aria-label={`${unread} اعلان جدید`} />
        )}
      </Link>
      <Link to="/host/listings" role="menuitem">
        {fa.nav.myListings}
      </Link>
      <Link to="/host/new-listing?demo=1" role="menuitem">
        {fa.nav.newHome}
      </Link>
      <Link to="/host/new-listing?demo=1" role="menuitem">
        {fa.nav.newExperience}
      </Link>
      <Link to="/host/new-listing?demo=1" role="menuitem">
        {fa.nav.newService}
      </Link>
    </NavFlyout>
  );
}
