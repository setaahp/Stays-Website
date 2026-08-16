import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { useMessageNotifBadge } from '../hooks/useMessageNotifBadge';
import { useEffect, useState } from 'react';
import { staysApi } from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { IconBell, IconMessage } from '../design-system/icons';

/** Airbnb-like unread badges for messages + notifications in header */
export function HeaderInboxLinks() {
  const { user, isHostMode } = useAuth();
  const { m } = useI18n();
  const [notifUnread, setNotifUnread] = useState(0);
  const msgUnread = useMessageNotifBadge();

  useEffect(() => {
    if (!user) {
      setNotifUnread(0);
      return;
    }
    const refresh = () => {
      staysApi
        .myNotifications()
        .then((r) => setNotifUnread(r.unread_count ?? r.data.filter((n) => !n.read).length))
        .catch(() => setNotifUnread(0));
    };
    refresh();
    const timer = window.setInterval(refresh, 12_000);
    window.addEventListener(STAYS_NOTIFICATIONS_CHANGED, refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(STAYS_NOTIFICATIONS_CHANGED, refresh);
    };
  }, [user?.id]);

  if (!user) return null;

  const messagesTo = isHostMode ? '/host/messages' : '/messages';

  return (
    <div className="zw-header__inbox">
      <Link to={messagesTo} className="zw-header__icon-link" aria-label={m.messages.title}>
        <IconMessage size={20} />
        {msgUnread > 0 && <span className="zw-header__dot site-nav__dot site-nav__dot--pulse" aria-hidden />}
      </Link>
      <Link to="/notifications" className="zw-header__icon-link" aria-label={m.notifications.title}>
        <IconBell size={20} />
        {notifUnread > 0 && (
          <span className="zw-header__badge">{notifUnread > 9 ? '9+' : notifUnread}</span>
        )}
      </Link>
    </div>
  );
}
