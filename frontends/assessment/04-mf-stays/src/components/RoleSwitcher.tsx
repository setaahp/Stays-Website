import { useAuth } from '../context/AuthContext';
import { fa } from '../i18n/fa';

export function RoleSwitcher() {
  const { user, switchDemoRole } = useAuth();

  const switchRole = async (role: 'guest' | 'host') => {
    await switchDemoRole(role);
    // Stay on the current page (e.g. home) — do not navigate away.
  };

  return (
    <div className="role-switcher" title={fa.nav.switchRole}>
      <button
        type="button"
        className={user && !user.is_host ? 'is-active' : ''}
        onClick={() => void switchRole('guest')}
      >
        {fa.nav.roleGuest}
      </button>
      <button
        type="button"
        className={user?.is_host ? 'is-active' : ''}
        onClick={() => void switchRole('host')}
      >
        {fa.nav.roleHost}
      </button>
    </div>
  );
}
