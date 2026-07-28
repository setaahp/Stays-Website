import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/LocaleContext';
import { IconMenu, IconUser } from './icons/SabatIcons';

/** Airbnb-style circular menu for logged-out users (hamburger + avatar). */
export function GuestMenu() {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`zw-user-menu${open ? ' is-open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="zw-user-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="منوی حساب"
        onClick={() => setOpen((v) => !v)}
      >
        <IconMenu size={16} className="zw-user-menu__menu-icon" />
        <span className="zw-user-menu__avatar" aria-hidden>
          <IconUser size={18} />
        </span>
      </button>

      {open && (
        <div className="zw-user-menu__panel" role="menu">
          <Link to="/signup" className="zw-user-menu__item zw-user-menu__item--strong" role="menuitem" onClick={() => setOpen(false)}>
            {m.nav.signup}
          </Link>
          <Link to="/login" className="zw-user-menu__item" role="menuitem" onClick={() => setOpen(false)}>
            {m.nav.login}
          </Link>
          <div className="zw-user-menu__divider" />
          <Link to="/host/new-listing?demo=1" className="zw-user-menu__item" role="menuitem" onClick={() => setOpen(false)}>
            {m.nav.becomeHost}
          </Link>
          <Link to="/help" className="zw-user-menu__item" role="menuitem" onClick={() => setOpen(false)}>
            مرکز راهنما
          </Link>
        </div>
      )}
    </div>
  );
}
