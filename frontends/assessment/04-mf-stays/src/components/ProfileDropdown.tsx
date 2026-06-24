import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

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
              Wishlists
            </Item>
            <Item to="/trips" onClick={close} active={isActive('/trips')}>
              Trips
            </Item>
            <Item to="/messages" onClick={close} active={isActive('/messages')}>
              Messages
            </Item>
            <Item to="/notifications" onClick={close} active={isActive('/notifications')}>
              Notifications
            </Item>
          </Section>

          <Section title="Account">
            <Item to="/profile" onClick={close} active={isActive('/profile')}>
              Profile
            </Item>
            <Item to="/account/settings" onClick={close} active={isActive('/account/settings')}>
              Account settings
            </Item>
            <Item to="/account/languages" onClick={close} active={isActive('/account/languages')}>
              Languages &amp; currency
            </Item>
            <Item to="/help" onClick={close} active={isActive('/help')}>
              Help Center
            </Item>
          </Section>

          <Section title="Hosting">
            {!isHost && (
              <Item
                to="/host/new-listing?demo=1"
                onClick={close}
                active={isActive('/host/new-listing')}
                hint="It's easy to start hosting and earn extra income."
              >
                Become a host
              </Item>
            )}
            {isHost && (
              <Item to="/host/listings" onClick={close} active={isActive('/host/listings')}>
                Host dashboard
              </Item>
            )}
            <Item to="/host/refer" onClick={close} active={isActive('/host/refer')}>
              Refer a Host
            </Item>
            <Item to="/host/cohost" onClick={close} active={isActive('/host/cohost')}>
              Find a co-host
            </Item>
          </Section>

          <Section>
            <Item to="/gift-cards" onClick={close} active={isActive('/gift-cards')}>
              Gift cards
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
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
