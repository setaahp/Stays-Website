import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { staysApi } from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { useAuth } from '../context/AuthContext';
import { useBookingNotifBadge } from '../hooks/useBookingNotifBadge';
import { useMessageNotifBadge } from '../hooks/useMessageNotifBadge';
import { useI18n } from '../i18n/LocaleContext';
import {
  IconBell,
  IconChevronLeft,
  IconCircleHelp,
  IconHeart,
  IconHousePlus,
  IconLanguages,
  IconLogOut,
  IconLuggage,
  IconMenu,
  IconMessage,
  IconSettings,
  IconUser,
  type IconProps,
} from '../design-system/icons';

type MenuIcon = ComponentType<IconProps>;

type MenuItemDef = {
  to: string;
  label: string;
  icon: MenuIcon;
  badge?: number;
  badgeVariant?: 'count' | 'dot';
  active?: boolean;
};

function pathMatches(pathname: string, to: string): boolean {
  const base = to.split('?')[0] ?? to;
  if (pathname === base) return true;
  if (base !== '/' && pathname.startsWith(`${base}/`)) return true;
  return false;
}

function MenuItem({
  to,
  label,
  icon: Icon,
  badge,
  badgeVariant = 'count',
  active,
  onClick,
}: MenuItemDef & { onClick: () => void }) {
  return (
    <Link
      to={to}
      className={`profile-dropdown__item${active ? ' is-active' : ''}`}
      role="menuitem"
      onClick={onClick}
    >
      <span className="profile-dropdown__item-icon" aria-hidden>
        <Icon size={18} />
      </span>
      <span className="profile-dropdown__item-label">{label}</span>
      {badge != null && badge > 0
        ? badgeVariant === 'dot'
          ? <span className="site-nav__dot site-nav__dot--pulse" aria-hidden />
          : (
            <span className="profile-dropdown__badge" aria-label={`${badge}`}>
              {badge > 99 ? '۹۹+' : badge.toLocaleString('fa-IR')}
            </span>
            )
        : null}
      <span className="profile-dropdown__item-chevron" aria-hidden>
        <IconChevronLeft size={16} />
      </span>
    </Link>
  );
}

function Section({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="profile-dropdown__section">
      {title && <p className="profile-dropdown__section-title">{title}</p>}
      <div className="profile-dropdown__section-items">{children}</div>
    </div>
  );
}

export function ProfileDropdown() {
  const { user, logout, isHostMode, setViewMode } = useAuth();
  const { m, locale } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [entered, setEntered] = useState(false);
  const [notifUnread, setNotifUnread] = useState(0);
  const msgUnread = useMessageNotifBadge();
  const bookingUnread = useBookingNotifBadge();
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<HTMLElement[]>([]);
  const menuId = useId();

  useEffect(() => {
    if (open) {
      setVisible(true);
      const id = window.requestAnimationFrame(() => setEntered(true));
      return () => window.cancelAnimationFrame(id);
    }
    setEntered(false);
    if (!visible) return;
    const t = window.setTimeout(() => setVisible(false), 200);
    return () => window.clearTimeout(t);
  }, [open, visible]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!user) return;
    const loadBadges = () => {
      void staysApi
        .myNotifications({ unread: true })
        .then((r) => setNotifUnread(r.unread_count ?? r.data.length))
        .catch(() => setNotifUnread(0));
    };
    loadBadges();
    const timer = window.setInterval(loadBadges, 8_000);
    window.addEventListener(STAYS_NOTIFICATIONS_CHANGED, loadBadges);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(STAYS_NOTIFICATIONS_CHANGED, loadBadges);
    };
  }, [user?.id]);

  if (!user) return null;

  const initial = (user.full_name || user.username || 'U').charAt(0).toUpperCase();
  const isHost = isHostMode;
  const close = () => setOpen(false);
  const isActive = (to: string) => pathMatches(pathname, to);

  const activityItems: MenuItemDef[] = [
    { to: '/wishlist', label: 'علاقه‌مندی‌ها', icon: IconHeart, active: isActive('/wishlist') },
    { to: '/trips', label: 'سفرهای من', icon: IconLuggage, active: isActive('/trips') },
    {
      to: '/messages',
      label: 'پیام‌ها',
      icon: IconMessage,
      badge: msgUnread,
      badgeVariant: 'dot',
      active: isActive('/messages'),
    },
    {
      to: '/notifications',
      label: 'اعلان‌ها',
      icon: IconBell,
      badge: notifUnread,
      active: isActive('/notifications'),
    },
  ];

  const accountItems: MenuItemDef[] = [
    { to: '/profile', label: 'پروفایل', icon: IconUser, active: isActive('/profile') },
    {
      to: '/account-settings/personal-info',
      label: 'تنظیمات حساب',
      icon: IconSettings,
      active: isActive('/account-settings'),
    },
    {
      to: '/account-settings/languages',
      label: m.lang.title,
      icon: IconLanguages,
      active: isActive('/account-settings/languages'),
    },
    { to: '/help', label: 'مرکز راهنما', icon: IconCircleHelp, active: isActive('/help') },
  ];

  const hostItems: MenuItemDef[] = isHost
    ? [
        {
          to: '/host/today',
          label: 'داشبورد میزبان',
          icon: IconHousePlus,
          active: isActive('/host/today') || isActive('/host/listings'),
        },
        {
          to: '/host/reservations',
          label: m.nav.reservations,
          icon: IconLuggage,
          badge: bookingUnread,
          active: isActive('/host/reservations'),
        },
        {
          to: '/host/become',
          label: m.nav.listPlace,
          icon: IconHousePlus,
          active: isActive('/host/become'),
        },
      ]
    : [];

  const focusItem = (index: number) => {
    const el = itemRefs.current[index];
    el?.focus();
  };

  const collectItems = () => {
    const panel = rootRef.current?.querySelector('.profile-dropdown__panel');
    if (!panel) return;
    itemRefs.current = Array.from(
      panel.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
  };

  useEffect(() => {
    if (open && visible) {
      collectItems();
      window.requestAnimationFrame(() => focusItem(0));
    }
  }, [open, visible]);

  const onMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current;
    if (!items.length) return;
    const current = items.findIndex((el) => el === document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusItem(current < 0 ? 0 : (current + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusItem(current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusItem(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusItem(items.length - 1);
    }
  };

  return (
    <div
      className={`zw-user-menu profile-dropdown${open ? ' is-open' : ''}${visible && !open ? ' is-closing' : ''}`}
      ref={rootRef}
    >
      <button
        type="button"
        className="zw-user-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="منوی حساب"
        onClick={() => setOpen((v) => !v)}
      >
        <IconMenu size={16} className="zw-user-menu__menu-icon" />
        {user.avatar_url ? (
          <img src={user.avatar_url} alt="" className="zw-user-menu__avatar-img" />
        ) : (
          <span className="zw-user-menu__avatar zw-user-menu__avatar--initial">{initial}</span>
        )}
        {(notifUnread > 0 || bookingUnread > 0 || msgUnread > 0) && (
          <span className="zw-user-menu__alert-dot" aria-hidden />
        )}
      </button>

      {visible && (
        <div
          id={menuId}
          className={`profile-dropdown__panel${entered ? ' is-open' : ' is-closing'}`}
          role="menu"
          aria-label="منوی حساب کاربری"
          onKeyDown={onMenuKeyDown}
        >
          <div className="profile-dropdown__header">
            <div className="profile-dropdown__header-avatar" aria-hidden>
              {user.avatar_url ? (
                <img src={user.avatar_url} alt="" />
              ) : (
                <span>{initial}</span>
              )}
            </div>
            <div className="profile-dropdown__header-meta">
              <strong className="profile-dropdown__header-name">{user.full_name}</strong>
              <span className="profile-dropdown__header-caption">حساب کاربری</span>
              <Link to="/profile" className="profile-dropdown__header-link" onClick={close}>
                مشاهده پروفایل
              </Link>
            </div>
          </div>

          <Section title="فعالیت‌ها">
            {activityItems.map((item) => (
              <MenuItem key={item.to} {...item} onClick={close} />
            ))}
          </Section>

          <Section title="حساب کاربری">
            {accountItems.map((item) => (
              <MenuItem key={item.to} {...item} onClick={close} />
            ))}
          </Section>

          {isHost ? (
            <Section title="میزبانی">
              {hostItems.map((item) => (
                <MenuItem key={item.to} {...item} onClick={close} />
              ))}
              <button
                type="button"
                className="profile-dropdown__item"
                role="menuitem"
                onClick={() => {
                  close();
                  navigate('/');
                  void setViewMode('guest');
                }}
              >
                <span className="profile-dropdown__item-icon" aria-hidden>
                  <IconLuggage size={18} />
                </span>
                <span className="profile-dropdown__item-label">
                  {locale === 'fa' ? 'تغییر به حالت مسافر' : 'Switch to traveling'}
                </span>
              </button>
            </Section>
          ) : user.is_host ? (
            <Section title="میزبانی">
              <button
                type="button"
                className="profile-dropdown__item"
                role="menuitem"
                onClick={() => {
                  close();
                  navigate('/host/today');
                  void setViewMode('host');
                }}
              >
                <span className="profile-dropdown__item-icon" aria-hidden>
                  <IconHousePlus size={18} />
                </span>
                <span className="profile-dropdown__item-label">
                  {locale === 'fa' ? 'تغییر به حالت میزبان' : 'Switch to hosting'}
                </span>
              </button>
            </Section>
          ) : (
            <div className="profile-dropdown__host-card">
              <div className="profile-dropdown__host-card-top">
                <span className="profile-dropdown__host-card-icon" aria-hidden>
                  <IconHousePlus size={20} />
                </span>
                <strong>میزبان شو</strong>
              </div>
              <p>از فضای خود درآمد کسب کن و مهمان‌های جدید بپذیر.</p>
              <Link
                to="/host/become"
                className="profile-dropdown__host-card-cta"
                role="menuitem"
                onClick={close}
              >
                شروع میزبانی
              </Link>
            </div>
          )}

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
              <IconLogOut size={18} aria-hidden />
              <span className="profile-dropdown__logout-label">خروج</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
