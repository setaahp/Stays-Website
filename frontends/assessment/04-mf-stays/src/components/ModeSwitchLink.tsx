import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { DetailModal } from './detail/DetailModal';
import { useState } from 'react';

const WIZARD_PATH = '/host/become';

/**
 * Airbnb-style header control: "Switch to traveling" / "Switch to hosting".
 * Pure UI mode toggle — does not log out or change account type.
 */
export function ModeSwitchLink() {
  const { user, loading, isHostMode, setViewMode } = useAuth();
  const { m, locale } = useI18n();
  const nav = useNavigate();
  const [becomeOpen, setBecomeOpen] = useState(false);

  if (loading || !user) return null;

  const switchToTraveling = async () => {
    await setViewMode('guest');
    nav('/');
  };

  const switchToHosting = async () => {
    if (!user.is_host) {
      setBecomeOpen(true);
      return;
    }
    await setViewMode('host');
    nav('/host/today');
  };

  const label = isHostMode
    ? locale === 'fa'
      ? 'تغییر به حالت مسافر'
      : 'Switch to traveling'
    : user.is_host
      ? locale === 'fa'
        ? 'تغییر به حالت میزبان'
        : 'Switch to hosting'
      : m.nav.becomeHost;

  return (
    <>
      <button
        type="button"
        className="zw-header__host-link zw-header__mode-switch"
        onClick={() => void (isHostMode ? switchToTraveling() : switchToHosting())}
      >
        {label}
      </button>

      <DetailModal
        open={becomeOpen}
        title={m.nav.becomeHost}
        onClose={() => setBecomeOpen(false)}
        className="zw-become-host-modal"
      >
        <p className="zw-become-host-modal__body">{m.becomeHost.modalBody}</p>
        <div className="zw-become-host-modal__actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setBecomeOpen(false);
              nav(WIZARD_PATH);
            }}
          >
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
