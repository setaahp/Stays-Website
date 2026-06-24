import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { en } from '../i18n/en';

export function RoleSwitcher() {
  const { user, switchDemoRole } = useAuth();
  const nav = useNavigate();

  const switchRole = async (role: 'guest' | 'host') => {
    await switchDemoRole(role);
    nav(role === 'host' ? '/host/reservations' : '/trips');
  };
  return (
    <div className="role-switcher" title={en.nav.switchRole}>
      <button
        type="button"
        className={user && !user.is_host ? 'is-active' : ''}
        onClick={() => switchRole('guest')}
      >
        {en.nav.roleGuest}
      </button>
      <button
        type="button"
        className={user?.is_host ? 'is-active' : ''}
        onClick={() => switchRole('host')}
      >
        {en.nav.roleHost}
      </button>
    </div>
  );
}
