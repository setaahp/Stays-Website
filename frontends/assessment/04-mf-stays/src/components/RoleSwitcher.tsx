import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useBookingNotifBadge } from '../hooks/useBookingNotifBadge';
import { useI18n } from '../i18n/LocaleContext';
import { DetailModal } from './detail/DetailModal';

const WIZARD_PATH = '/host/become';

export function RoleSwitcher() {
  const { user, isHostMode, setViewMode } = useAuth();
  const { m } = useI18n();
  const nav = useNavigate();
  const bookingUnread = useBookingNotifBadge();
  const [becomeOpen, setBecomeOpen] = useState(false);

  const switchRole = async (role: 'guest' | 'host') => {
    if (!user) {
      if (role === 'host') nav('/signup?intent=host');
      else nav('/login');
      return;
    }
    if (role === 'host' && !user.is_host) {
      // Prompt first — do not set is_host or enter host mode.
      setBecomeOpen(true);
      return;
    }
    await setViewMode(role);
    if (role === 'host') nav('/host/today');
    else nav('/');
  };

  const startHosting = () => {
    setBecomeOpen(false);
    nav(WIZARD_PATH);
  };

  const guestActive = !user || !isHostMode;
  const hostActive = Boolean(user && isHostMode);

  return (
    <>
      <div className="role-switcher" title={m.nav.switchRole}>
        <button
          type="button"
          className={guestActive ? 'is-active' : ''}
          onClick={() => void switchRole('guest')}
        >
          {m.nav.roleGuest}
        </button>
        <button
          type="button"
          className={hostActive ? 'is-active' : ''}
          onClick={() => void switchRole('host')}
        >
          {m.nav.roleHost}
          {bookingUnread > 0 && <span className="role-switcher__dot" aria-hidden />}
        </button>
      </div>

      <DetailModal
        open={becomeOpen}
        title={m.nav.becomeHost}
        onClose={() => setBecomeOpen(false)}
        className="zw-become-host-modal"
      >
        <p className="zw-become-host-modal__body">{m.becomeHost.modalBody}</p>
        <div className="zw-become-host-modal__actions">
          <button type="button" className="btn btn-primary" onClick={startHosting}>
            {m.becomeHost.cta}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setBecomeOpen(false)}>
            {m.becomeHost.back}
          </button>
        </div>
      </DetailModal>
    </>
  );
}
