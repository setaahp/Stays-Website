import { useAuth } from '../context/AuthContext';
import { useBookingNotifBadge } from '../hooks/useBookingNotifBadge';
import { useI18n } from '../i18n/LocaleContext';

export function RoleSwitcher() {
  const { user, switchDemoRole } = useAuth();
  const { m } = useI18n();
  const bookingUnread = useBookingNotifBadge();

  const switchRole = async (role: 'guest' | 'host') => {
    await switchDemoRole(role);
  };

  return (
    <div className="role-switcher" title={m.nav.switchRole}>
      <button
        type="button"
        className={user && !user.is_host ? 'is-active' : ''}
        onClick={() => void switchRole('guest')}
      >
        {m.nav.roleGuest}
      </button>
      <button
        type="button"
        className={user?.is_host ? 'is-active' : ''}
        onClick={() => void switchRole('host')}
      >
        {m.nav.roleHost}
        {bookingUnread > 0 && <span className="role-switcher__dot" aria-hidden />}
      </button>
    </div>
  );
}
