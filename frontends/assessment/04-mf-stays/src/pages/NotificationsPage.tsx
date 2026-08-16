import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { staysApi, type StaysNotification } from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { isHostLeaveReviewPrompt, localizeNotification } from '../utils/localizeNotification';
import { formatJalaliDateTime } from '../utils/jalaali';

type NotifTab = 'all' | 'bookings' | 'messages' | 'payments' | 'calendar';

function matchesTab(type: string, tab: NotifTab): boolean {
  if (tab === 'all') return true;
  const t = type.toLowerCase();
  // Reviews stay under bookings — no extra tab for a rare event.
  if (tab === 'bookings') {
    return t.startsWith('booking') || t.startsWith('review') || t === 'leave_review';
  }
  if (tab === 'messages') return t.startsWith('message');
  if (tab === 'payments') return t.startsWith('payment');
  if (tab === 'calendar') return t.startsWith('calendar');
  return true;
}

/** Airbnb-like Notifications inbox */
export function NotificationsPage() {
  const { user, isHostMode, setViewMode } = useAuth();
  const { m } = useI18n();
  const navigate = useNavigate();
  const [items, setItems] = useState<StaysNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<NotifTab>('all');

  const load = () =>
    staysApi
      .myNotifications()
      .then((r) => {
        setItems(r.data);
        setUnread(r.unread_count);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));

  useEffect(() => {
    if (!user) return;
    void load();
    const onChange = () => void load();
    window.addEventListener(STAYS_NOTIFICATIONS_CHANGED, onChange);
    return () => window.removeEventListener(STAYS_NOTIFICATIONS_CHANGED, onChange);
  }, [user]);

  const filtered = useMemo(() => items.filter((n) => matchesTab(n.type, tab)), [items, tab]);
  const tabUnread = useMemo(
    () => filtered.filter((n) => !n.read).length,
    [filtered],
  );

  async function openNotification(n: StaysNotification) {
    if (!n.read) {
      await staysApi.markNotificationRead(n.id);
      window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));
      await load();
    }
    const listingId = Number(n.payload?.listing_id || 0);
    const senderId = Number(n.payload?.sender_id || 0);
    if (n.type.startsWith('message') && listingId) {
      const q = new URLSearchParams();
      q.set('listing', String(listingId));
      if (senderId) q.set('guest', String(senderId));
      navigate(`/messages?${q.toString()}`);
      return;
    }
    if (n.type === 'review_host_reply' && listingId) {
      const reviewId = Number(n.payload?.review_id || 0);
      const path = reviewId
        ? `/listing/${listingId}?review=${reviewId}#review-${reviewId}`
        : `/listing/${listingId}#reviews`;
      navigate(path);
      return;
    }
    const bookingId = Number(n.payload?.booking_id || 0);
    if (n.type === 'leave_review' && bookingId) {
      if (isHostLeaveReviewPrompt(n)) {
        // Host booking pages require host view mode; otherwise RequireHost sends users away.
        if (user?.is_host) await setViewMode('host');
        navigate(`/host/bookings/${bookingId}?review=1`);
      } else {
        navigate(`/trips/${bookingId}?review=1`);
      }
      return;
    }
    if ((n.type.startsWith('booking') || n.type.startsWith('payment')) && bookingId) {
      // Guest-facing types must open trip detail (payment CTA lives there), even if user is also a host.
      const guestFacing = new Set([
        'booking_accepted',
        'booking_rejected',
        'payment_confirmed',
        'booking_expired_payment',
        'booking_expired_approval',
      ]);
      const hostFacing = new Set([
        'booking_request',
        'booking_instant',
        'payment_received',
        'booking_expired',
      ]);
      const cancelledBy = String(n.payload?.cancelled_by ?? '');
      const isGuestNotif =
        guestFacing.has(n.type) || (n.type === 'booking_cancelled' && cancelledBy === 'host');
      const isHostNotif =
        hostFacing.has(n.type) || (n.type === 'booking_cancelled' && cancelledBy === 'guest');

      if (isGuestNotif) {
        navigate(`/trips/${bookingId}`);
        return;
      }
      if (isHostNotif || isHostMode) {
        if (n.type === 'booking_request' || n.type === 'booking_instant') {
          navigate('/host/reservations');
          return;
        }
        navigate(`/host/bookings/${bookingId}`);
        return;
      }
      navigate(`/trips/${bookingId}`);
    }
  }

  async function markAll() {
    await staysApi.markAllNotificationsRead();
    window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));
    await load();
  }

  const tabs: Array<{ id: NotifTab; label: string }> = [
    { id: 'all', label: m.notifications.tabAll },
    { id: 'bookings', label: m.notifications.tabBookings },
    { id: 'messages', label: m.notifications.tabMessages },
    { id: 'payments', label: m.notifications.tabPayments },
    { id: 'calendar', label: m.notifications.tabCalendar },
  ];

  if (!user) {
    return (
      <div className="container page zw-notifications">
        <h1>{m.notifications.title}</h1>
        <p className="muted">
          <Link to="/login">{m.nav.login}</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="container page zw-notifications">
      <header className="zw-notifications__head">
        <div className="zw-notifications__intro">
          <div className="zw-account-icon" aria-hidden>
            <Bell size={24} strokeWidth={1.75} />
          </div>
          <div>
            <h1>{m.notifications.title}</h1>
            <p className="muted zw-notifications__subtitle">{m.notifications.subtitle}</p>
            <p className="zw-notifications__meta">
              {unread > 0
                ? m.notifications.unreadCount.replace('{{count}}', String(unread))
                : m.notifications.allRead}
            </p>
          </div>
        </div>
        {unread > 0 && (
          <button type="button" className="btn btn-outline btn-sm zw-notifications__mark-all" onClick={() => void markAll()}>
            {m.notifications.markAll}
          </button>
        )}
      </header>

      <div className="zw-notifications__tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`zw-notifications__tab${tab === t.id ? ' is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab !== 'all' && tabUnread > 0 && (
        <p className="muted zw-notifications__tab-meta">
          {m.notifications.unreadCount.replace('{{count}}', String(tabUnread))}
        </p>
      )}
      {error && <p className="error">{error}</p>}

      {filtered.length === 0 ? (
        <div className="zw-account-empty">
          <p className="zw-account-empty__title">{m.notifications.empty}</p>
          <p className="muted">{m.notifications.emptyHint}</p>
        </div>
      ) : (
        <ul className="zw-notifications__list">
          {filtered.map((n) => {
            const text = localizeNotification(n);
            return (
              <li key={n.id} className={`zw-notifications__item${n.read ? '' : ' is-unread'}`}>
                <button
                  type="button"
                  className="zw-notifications__btn"
                  onClick={() => void openNotification(n)}
                >
                  <span className="zw-notifications__dot" aria-hidden />
                  <span className="zw-notifications__body">
                    <strong>{text.title}</strong>
                    <span className="muted">{text.body}</span>
                    <time className="zw-notifications__time" dateTime={n.created_at}>
                      {formatJalaliDateTime(n.created_at)}
                    </time>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
