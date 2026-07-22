import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fa } from '../i18n/fa';

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="profile-dropdown__section">
      {title && <p className="profile-dropdown__section-title">{title}</p>}
      {children}
    </div>
  );
}

function Item({
  to,
  onClick,
  children,
  hint,
  active,
}: {
  to?: string;
  onClick?: () => void;
  children: ReactNode;
  hint?: string;
  active?: boolean;
}) {
  const className = `profile-dropdown__item${active ? ' is-active' : ''}`;
  const inner = (
    <>
      <span className="profile-dropdown__item-text">{children}</span>
      {hint && <span className="profile-dropdown__item-hint">{hint}</span>}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={className} role="menuitem" onClick={onClick}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" className={className} role="menuitem" onClick={onClick}>
      {inner}
    </button>
  );
}

function pathMatches(pathname: string, to: string): boolean {
  if (pathname === to) return true;
  if (to !== '/' && pathname.startsWith(`${to}/`)) return true;
  return false;
}

export function ProfileDropdown() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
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

  if (!user) return null;

  const initial = (user.full_name || user.username || 'U').charAt(0).toUpperCase();
  const isHost = Boolean(user.is_host);
  const close = () => setOpen(false);
  const isActive = (to: string) => pathMatches(pathname, to);

  return (
    <div className={`profile-dropdown${open ? ' is-open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="profile-dropdown__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {user.avatar_url ? (
          <img src={user.avatar_url} alt="" className="profile-dropdown__avatar" />
        ) : (
          <span className="profile-dropdown__avatar profile-dropdown__avatar--initial">{initial}</span>
        )}
      </button>

      {open && (
        <div className="profile-dropdown__panel" role="menu">
          <Section>
            <Item to="/wishlist" onClick={close} active={isActive('/wishlist')}>
              علاقه‌مندی‌ها
            </Item>
            <Item to="/trips" onClick={close} active={isActive('/trips')}>
              سفرهای من
            </Item>
            <Item to="/messages" onClick={close} active={isActive('/messages')}>
              پیام‌ها
            </Item>
            <Item to="/notifications" onClick={close} active={isActive('/notifications')}>
              اعلان‌ها
            </Item>
          </Section>

          <Section title="حساب کاربری">
            <Item to="/profile" onClick={close} active={isActive('/profile')}>
              پروفایل
            </Item>
            <Item to="/account/settings" onClick={close} active={isActive('/account/settings')}>
              تنظیمات حساب
            </Item>
            <Item to="/account/languages" onClick={close} active={isActive('/account/languages')}>
              زبان و واحد پول
            </Item>
            <Item to="/help" onClick={close} active={isActive('/help')}>
              مرکز راهنما
            </Item>
          </Section>

          <Section title="میزبانی">
            {!isHost && (
              <Item
                to="/host/new-listing?demo=1"
                onClick={close}
                active={isActive('/host/new-listing')}
                hint="شروع میزبانی ساده است و می‌تواند درآمد اضافه بسازد."
              >
                میزبان شو
              </Item>
            )}
            {isHost && (
              <>
                <Item to="/host/listings" onClick={close} active={isActive('/host/listings')}>
                  داشبورد میزبان
                </Item>
                <Item to="/host/reservations" onClick={close} active={isActive('/host/reservations')}>
                  {fa.nav.reservations}
                </Item>
                <Item
                  to="/host/new-listing?demo=1"
                  onClick={close}
                  active={isActive('/host/new-listing')}
                >
                  {fa.nav.listPlace}
                </Item>
              </>
            )}
          </Section>

          <Section>
            <Item to="/gift-cards" onClick={close} active={isActive('/gift-cards')}>
              کارت هدیه
            </Item>
          </Section>

          <div className="profile-dropdown__footer">
            <button
              type="button"
              className="profile-dropdown__logout"
              role="menuitem"
              onClick={() => {
                close();
                logout();
              }}
            >
              خروج
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
