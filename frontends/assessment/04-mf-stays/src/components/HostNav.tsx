import { Link, useLocation } from 'react-router-dom';
import { useBookingNotifBadge } from '../hooks/useBookingNotifBadge';
import { useMessageNotifBadge } from '../hooks/useMessageNotifBadge';
import { useI18n } from '../i18n/LocaleContext';

const LINKS = [
  { to: '/host/listings', labelKey: 'listings' as const },
  { to: '/host/reservations', labelKey: 'reservations' as const },
  { to: '/messages', labelKey: 'messages' as const },
  { to: '/host/earnings', labelKey: 'earnings' as const },
  { to: '/host/cohost', labelKey: 'cohost' as const },
  { to: '/host/refer', labelKey: 'refer' as const },
];

/** Airbnb Today-style host hub strip */
export function HostNav() {
  const { pathname } = useLocation();
  const { m, locale } = useI18n();
  const bookingUnread = useBookingNotifBadge();
  const messageUnread = useMessageNotifBadge();

  const labels: Record<(typeof LINKS)[number]['labelKey'], string> = {
    listings: locale === 'fa' ? 'آگهی‌ها' : 'Listings',
    reservations: m.nav.reservations,
    messages: m.messages.title,
    earnings: locale === 'fa' ? 'درآمد' : 'Earnings',
    cohost: m.cohost.title,
    refer: m.refer.title,
  };

  return (
    <nav className="zw-host-nav" aria-label={locale === 'fa' ? 'منوی میزبان' : 'Host menu'}>
      <div className="zw-host-nav__links">
        {LINKS.map((l) => {
          const active = pathname === l.to || pathname.startsWith(`${l.to}/`);
          const showBookingBadge = l.labelKey === 'reservations' && bookingUnread > 0;
          const showMessageDot = l.labelKey === 'messages' && messageUnread > 0;
          return (
            <Link key={l.to} to={l.to} className={`zw-host-nav__link${active ? ' is-active' : ''}`}>
              {labels[l.labelKey]}
              {showBookingBadge && (
                <span className="zw-host-nav__badge" aria-label={`${bookingUnread}`}>
                  {bookingUnread > 9 ? '9+' : bookingUnread.toLocaleString('fa-IR')}
                </span>
              )}
              {showMessageDot && <span className="site-nav__dot site-nav__dot--pulse" aria-hidden />}
            </Link>
          );
        })}
      </div>
      <Link to="/host/new-listing?demo=1" className="zw-host-nav__cta">
        {m.nav.listPlace}
      </Link>
    </nav>
  );
}
