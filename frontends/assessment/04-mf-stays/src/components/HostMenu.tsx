import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useBookingNotifBadge } from '../hooks/useBookingNotifBadge';
import { useI18n } from '../i18n/LocaleContext';
import { NavFlyout } from './NavFlyout';

/**
 * Host nav — same soft expanding pill as the guest menu.
 */
export function HostMenu() {
  const { m } = useI18n();
  const { isHostMode } = useAuth();
  const unread = useBookingNotifBadge();

  if (!isHostMode) return null;

  return (
    <NavFlyout label={m.nav.roleHost} badge={unread > 0}>
      <Link to="/host/reservations" role="menuitem" className="site-nav__menu-link">
        {m.nav.hostNotifications}
        {unread > 0 && (
          <span className="site-nav__dot" aria-label={`${unread} اعلان جدید`} />
        )}
      </Link>
      <Link to="/host/today" role="menuitem">
        امروز
      </Link>
      <Link to="/host/listings" role="menuitem">
        {m.nav.myListings}
      </Link>
      <Link to="/host/calendar" role="menuitem">
        تقویم
      </Link>
      <Link to="/host/messages" role="menuitem">
        پیام‌ها
      </Link>
      <Link to="/host/become/stay" role="menuitem">
        {m.nav.newHome}
      </Link>
      <Link to="/host/become/experience" role="menuitem">
        {m.nav.newExperience}
      </Link>
      <Link to="/host/become/service" role="menuitem">
        {m.nav.newService}
      </Link>
    </NavFlyout>
  );
}
