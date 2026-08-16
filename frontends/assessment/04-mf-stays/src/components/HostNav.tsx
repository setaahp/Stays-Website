import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useMessageNotifBadge } from '../hooks/useMessageNotifBadge';
import { useI18n } from '../i18n/LocaleContext';

type HostTab = {
  to: string;
  labelFa: string;
  labelEn: string;
  /** Match paths beyond exact `to` (e.g. per-listing calendar). */
  match?: (pathname: string) => boolean;
};

const TABS: HostTab[] = [
  {
    to: '/host/today',
    labelFa: 'امروز',
    labelEn: 'Today',
    match: (p) => p === '/host/today' || p === '/host/today/',
  },
  {
    to: '/host/calendar',
    labelFa: 'تقویم',
    labelEn: 'Calendar',
    match: (p) => p === '/host/calendar' || p.startsWith('/host/calendar/') || /\/host\/listings\/[^/]+\/calendar/.test(p),
  },
  {
    to: '/host/listings',
    labelFa: 'آگهی‌ها',
    labelEn: 'Listings',
    match: (p) =>
      (p === '/host/listings' || p === '/host/listings/') &&
      !/\/host\/listings\/[^/]+\/calendar/.test(p),
  },
  {
    to: '/host/messages',
    labelFa: 'پیام‌ها',
    labelEn: 'Messages',
    match: (p) => p === '/host/messages' || p.startsWith('/host/messages/'),
  },
];

/**
 * Airbnb-style host hub tabs — only while logged-in host mode is on.
 * RTL DOM order mirrors LTR (Today → Calendar → Listings → Messages).
 */
export function HostNav() {
  const { isHostMode } = useAuth();
  const { pathname } = useLocation();
  const { locale } = useI18n();
  const messageUnread = useMessageNotifBadge();

  if (!isHostMode) return null;

  return (
    <nav className="zw-host-nav" aria-label={locale === 'fa' ? 'منوی میزبان' : 'Host menu'}>
      <div className="zw-host-nav__inner">
        <div className="zw-host-nav__links" role="tablist">
          {TABS.map((tab) => {
            const active = tab.match ? tab.match(pathname) : pathname === tab.to || pathname.startsWith(`${tab.to}/`);
            const label = locale === 'fa' ? tab.labelFa : tab.labelEn;
            const showMsgDot = tab.to === '/host/messages' && messageUnread > 0;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.to === '/host/today' || tab.to === '/host/listings'}
                className={() => `zw-host-nav__link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                {label}
                {showMsgDot ? <span className="zw-host-nav__dot" aria-hidden /> : null}
              </NavLink>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
