import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import {
  staysApi,
  type Message,
  type MessageBookingContext,
  type MessageThread,
  type StaysNotification,
} from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { bookingStatusLabel } from '../utils/bookingStatusLabel';
import { formatJalaliDateTime, formatJalaliRange } from '../utils/jalaali';

function refreshBadges() {
  window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));
}

function threadKey(listingId: number, otherUserId?: number | null) {
  return `${listingId}:${otherUserId ?? 0}`;
}

type ListingMeta = { id: number; host_id: number; title: string; photo: string | null };

/** Airbnb-like Messages: thread list + conversation pane */
export function MessagesPage() {
  const { user } = useAuth();
  const { m, t } = useI18n();
  const [params, setParams] = useSearchParams();
  const listingId = Number(params.get('listing') || 0) || null;
  const guestIdParam = Number(params.get('guest') || 0) || null;

  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [listingMeta, setListingMeta] = useState<ListingMeta | null>(null);
  const [bookingCtx, setBookingCtx] = useState<MessageBookingContext | null>(null);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [unreadThreadKeys, setUnreadThreadKeys] = useState<Set<string>>(new Set());
  const bubblesRef = useRef<HTMLDivElement>(null);

  const sortedThreads = useMemo(
    () => [...threads].sort((a, b) => String(b.last_at).localeCompare(String(a.last_at))),
    [threads],
  );

  const active = useMemo(() => {
    if (!listingId) return null;
    if (guestIdParam) {
      return (
        sortedThreads.find(
          (th) => th.listing_id === listingId && Number(th.other_user_id) === guestIdParam,
        ) ?? null
      );
    }
    return sortedThreads.find((th) => th.listing_id === listingId) ?? null;
  }, [sortedThreads, listingId, guestIdParam]);

  const peerId = guestIdParam || (active ? Number(active.other_user_id) : null);

  const isListingHost = useMemo(() => {
    if (!user || !listingMeta) return Boolean(user?.is_host && peerId && peerId !== user.id);
    return Number(listingMeta.host_id) === Number(user.id);
  }, [user, listingMeta, peerId]);

  const listingTitle =
    listingMeta?.title ||
    active?.listing_title ||
    bookingCtx?.listing_title ||
    sortedThreads.find((th) => th.listing_id === listingId)?.listing_title ||
    null;

  const peerName = active?.other_user_name || (isListingHost ? 'مهمان' : 'میزبان');

  const guestIdForContext = useMemo(() => {
    if (!user || !peerId) return null;
    return isListingHost ? peerId : user.id;
  }, [user, peerId, isListingHost]);

  const loadInbox = () =>
    staysApi
      .messageInbox()
      .then((r) => setThreads(Array.isArray(r.data) ? r.data : []))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));

  const loadUnreadThreads = () =>
    staysApi
      .myNotifications({ unread: true, type: 'message' })
      .then((r) => {
        const next = new Set<string>();
        (r.data ?? []).forEach((n: StaysNotification) => {
          const unreadListingId = Number(n.payload?.listing_id || 0);
          if (!unreadListingId) return;
          const unreadSenderId = Number(n.payload?.sender_id || 0);
          next.add(threadKey(unreadListingId, unreadSenderId || null));
        });
        setUnreadThreadKeys(next);
      })
      .catch(() => setUnreadThreadKeys(new Set()));

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([loadInbox(), loadUnreadThreads()]).finally(() => setLoading(false));
  }, [user?.id]);

  // If URL has listing but no guest, pick the newest thread peer for that listing.
  useEffect(() => {
    if (!listingId || guestIdParam || !active?.other_user_id) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('listing', String(listingId));
        next.set('guest', String(active.other_user_id));
        return next;
      },
      { replace: true },
    );
  }, [listingId, guestIdParam, active?.other_user_id, setParams]);

  useEffect(() => {
    if (!user?.id || !listingId) {
      setMessages([]);
      setListingMeta(null);
      return;
    }
    let cancelled = false;
    staysApi
      .getMessages(listingId, peerId ?? undefined)
      .then((r) => {
        if (cancelled) return;
        setMessages(Array.isArray(r.data) ? r.data : []);
        if (r.listing) setListingMeta(r.listing);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, listingId, peerId]);

  useEffect(() => {
    if (!user?.id || !listingId) return;
    setUnreadThreadKeys((prev) => {
      const next = new Set(prev);
      for (const key of Array.from(next)) {
        if (key.startsWith(`${listingId}:`)) next.delete(key);
      }
      return next;
    });
    staysApi
      .markNotificationsReadByType('message', { listingId })
      .then(() => refreshBadges())
      .catch(() => {});
  }, [user?.id, listingId, peerId]);

  useEffect(() => {
    if (!listingId || !guestIdForContext) {
      setBookingCtx(null);
      return;
    }
    staysApi
      .getMessageBookingContext(listingId, guestIdForContext)
      .then((r) => setBookingCtx(r.data))
      .catch(() => setBookingCtx(null));
  }, [listingId, guestIdForContext]);

  useEffect(() => {
    const el = bubblesRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, listingId, peerId]);

  async function send() {
    if (!user || !listingId || !body.trim()) return;
    setSending(true);
    setError(null);
    const text = body.trim();
    try {
      if (isListingHost) {
        if (!peerId) throw new Error('مخاطب گفتگو مشخص نیست.');
        await staysApi.replyMessage(listingId, peerId, text);
      } else {
        await staysApi.sendMessage(listingId, text);
      }
      setBody('');
      const r = await staysApi.getMessages(listingId, peerId ?? undefined);
      setMessages(Array.isArray(r.data) ? r.data : []);
      if (r.listing) setListingMeta(r.listing);
      await loadInbox();
      await staysApi.markNotificationsReadByType('message', { listingId }).catch(() => {});
      refreshBadges();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }

  if (!user) {
    return (
      <div className="container page zw-messages">
        <h1>{m.messages.title}</h1>
        <p className="muted">
          <Link to="/login">{m.nav.login}</Link>
        </p>
      </div>
    );
  }

  const statusDict = m.profile.status as Record<string, string>;
  const bookingLink =
    bookingCtx &&
    (isListingHost ? `/host/bookings/${bookingCtx.id}` : `/trips/${bookingCtx.id}`);

  return (
    <div className="container page zw-messages">
      <header className="zw-messages__hero">
        <div className="zw-account-icon" aria-hidden>
          <MessageCircle size={24} strokeWidth={1.75} />
        </div>
        <div>
          <h1 className="zw-messages__title">{m.messages.title}</h1>
          <p className="muted">{m.messages.subtitle}</p>
        </div>
      </header>
      {error && <p className="error">{error}</p>}
      <div className="zw-messages__shell">
        <aside className="zw-messages__list" aria-label={m.messages.inbox}>
          {loading && <p className="muted zw-messages__list-state">{m.messages.loading}</p>}
          {!loading && sortedThreads.length === 0 && (
            <div className="zw-messages__list-state">
              <p className="zw-account-empty__title">{m.messages.empty}</p>
              <p className="muted">{m.messages.emptyHint}</p>
            </div>
          )}
          {sortedThreads.map((th) => {
            const selected =
              th.listing_id === listingId && (!guestIdParam || Number(th.other_user_id) === guestIdParam);
            const unread = unreadThreadKeys.has(threadKey(th.listing_id, Number(th.other_user_id)));
            return (
              <button
                key={`${th.listing_id}-${th.other_user_id}`}
                type="button"
                className={`zw-messages__thread${selected ? ' is-active' : ''}`}
                onClick={() => {
                  setUnreadThreadKeys((prev) => {
                    const next = new Set(prev);
                    next.delete(threadKey(th.listing_id, Number(th.other_user_id)));
                    return next;
                  });
                  const next = new URLSearchParams();
                  next.set('listing', String(th.listing_id));
                  next.set('guest', String(th.other_user_id));
                  setParams(next);
                }}
              >
                {th.listing_photo ? (
                  <img src={th.listing_photo} alt="" className="zw-messages__thumb" />
                ) : (
                  <span className="zw-messages__thumb zw-messages__thumb--empty" />
                )}
                <span className="zw-messages__meta">
                  <strong>
                    {th.other_user_name || 'کاربر'}
                    {unread ? <span className="site-nav__dot site-nav__dot--pulse zw-messages__thread-dot" aria-hidden /> : null}
                    {th.is_inquiry ? (
                      <span className="zw-status-chip zw-status-chip--pending" style={{ marginInlineStart: 6, fontSize: 11 }}>
                        {m.inquiry.badge}
                      </span>
                    ) : null}
                  </strong>
                  <span className="muted">{th.listing_title || m.messages.listing}</span>
                  <span className="zw-messages__preview">{th.last_body}</span>
                </span>
              </button>
            );
          })}
        </aside>

        <section className="zw-messages__pane">
          {!listingId && (
            <div className="zw-messages__hint">
              <MessageCircle size={36} strokeWidth={1.5} aria-hidden />
              <p className="muted">{m.messages.pick}</p>
            </div>
          )}
          {listingId && (
            <>
              <header className="zw-messages__pane-head">
                <div>
                  <strong>{peerName}</strong>
                  <Link to={`/listing/${listingId}`} className="muted zw-messages__listing-link">
                    {listingTitle || m.messages.listing}
                  </Link>
                </div>
              </header>
              {bookingCtx && bookingLink && (
                <Link to={bookingLink} className="zw-booking-context">
                  {bookingCtx.listing_photo ? (
                    <img src={bookingCtx.listing_photo} alt="" className="zw-booking-context__photo" />
                  ) : (
                    <span className="zw-booking-context__photo zw-booking-context__photo--empty" />
                  )}
                  <span className="zw-booking-context__body">
                    <strong>{m.messages.bookingContext}</strong>
                    <span className="muted">{bookingCtx.listing_title || listingTitle}</span>
                    <span className="muted">
                      {formatJalaliRange(bookingCtx.check_in, bookingCtx.check_out)} ·{' '}
                      {t(m.messages.guests, { count: bookingCtx.guests })}
                    </span>
                    <span className="zw-booking-context__status">
                      {bookingStatusLabel(bookingCtx.status, statusDict)}
                    </span>
                  </span>
                </Link>
              )}
              {listingId && !bookingCtx && !isListingHost && (
                <p className="zw-demo-banner zw-messages__inquiry-banner" role="status">
                  {m.inquiry.threadBanner}
                </p>
              )}
              {listingId && !bookingCtx && isListingHost && peerId && (
                <p className="zw-demo-banner zw-messages__inquiry-banner" role="status">
                  {m.inquiry.hostThreadBanner}
                </p>
              )}
              <div className="zw-messages__bubbles" ref={bubblesRef}>
                {messages.length === 0 ? (
                  <p className="muted zw-messages__empty-thread">{m.inquiry.emptyThread}</p>
                ) : (
                  messages.map((msg) => {
                    const mine = Number(msg.sender_id) === Number(user.id);
                    return (
                      <div key={msg.id} className={`zw-messages__bubble${mine ? ' is-mine' : ''}`}>
                        <p>{msg.body}</p>
                        <time className="zw-messages__time" dateTime={msg.created_at}>
                          {formatJalaliDateTime(msg.created_at)}
                        </time>
                      </div>
                    );
                  })
                )}
              </div>
              <form
                className="zw-messages__composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <input
                  className="input zw-messages__input"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={m.messages.placeholder}
                  aria-label={m.messages.placeholder}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={sending || !body.trim() || (isListingHost && !peerId)}
                >
                  {m.messages.send}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
