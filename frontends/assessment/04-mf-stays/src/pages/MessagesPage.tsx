import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, CheckCheck, ImagePlus, MessageCircle, Send } from 'lucide-react';
import {
  staysApi,
  type Message,
  type MessageBookingContext,
  type MessageThread,
  type Preapproval,
} from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { bookingStatusLabel } from '../utils/bookingStatusLabel';
import { ListingPhoto } from '../components/ListingPhoto';
import { formatJalaliDateTime, formatJalaliRange } from '../utils/jalaali';

function refreshBadges() {
  window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));
}

function initials(name: string | null | undefined) {
  const parts = String(name || '?')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

function formatThreadTime(iso: string, locale: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString(locale === 'fa' ? 'fa-IR' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return d.toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function systemLabel(
  msg: Pick<Message, 'system_code' | 'body'>,
  dict: {
    systemBookingConfirmed: string;
    systemBookingRequest: string;
    systemCheckoutReminder: string;
    systemReviewReminder: string;
    systemPreapproval?: string;
  },
) {
  switch (msg.system_code) {
    case 'booking_confirmed':
      return dict.systemBookingConfirmed;
    case 'booking_request':
      return dict.systemBookingRequest;
    case 'checkout_reminder':
      return dict.systemCheckoutReminder;
    case 'review_reminder':
      return dict.systemReviewReminder;
    case 'preapproval_offer':
      return dict.systemPreapproval || msg.body;
    default:
      return msg.body;
  }
}

type ListingMeta = { id: number; host_id: number; title: string; photo: string | null };

const POLL_MS = 2200;
const INBOX_POLL_MS = 8000;
const MAX_ATTACH_BYTES = 480_000;

/** Airbnb-like Messages: thread list + conversation pane */
export function MessagesPage() {
  const { user } = useAuth();
  const { m, t, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const listingId = Number(params.get('listing') || 0) || null;
  const guestIdParam = Number(params.get('guest') || 0) || null;

  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [listingMeta, setListingMeta] = useState<ListingMeta | null>(null);
  const [bookingCtx, setBookingCtx] = useState<MessageBookingContext | null>(null);
  const [body, setBody] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rateWarn, setRateWarn] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [preapproval, setPreapproval] = useState<Preapproval | null>(null);
  const [preFormOpen, setPreFormOpen] = useState(false);
  const [preCheckIn, setPreCheckIn] = useState('');
  const [preCheckOut, setPreCheckOut] = useState('');
  const [preGuests, setPreGuests] = useState(2);
  const [prePrice, setPrePrice] = useState('');
  const [preMessage, setPreMessage] = useState('');
  const [preSaving, setPreSaving] = useState(false);
  const [preNote, setPreNote] = useState<string | null>(null);
  const bubblesRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stickBottom = useRef(true);
  const lastMsgIdRef = useRef(0);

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

  const peerName = active?.other_user_name || (isListingHost ? m.messages.guestFallback : m.messages.hostFallback);
  const peerAvatar = active?.other_user_avatar ?? null;

  const guestIdForContext = useMemo(() => {
    if (!user || !peerId) return null;
    return isListingHost ? peerId : user.id;
  }, [user, peerId, isListingHost]);

  useEffect(() => {
    if (!listingId || !guestIdForContext) {
      setPreapproval(null);
      return;
    }
    staysApi
      .threadPreapproval(listingId, guestIdForContext)
      .then((r) => setPreapproval(r.data))
      .catch(() => setPreapproval(null));
  }, [listingId, guestIdForContext, messages.length]);

  const submitPreapproval = async () => {
    if (!listingId || !peerId || !preCheckIn || !preCheckOut || !prePrice) return;
    setPreSaving(true);
    setPreNote(null);
    try {
      const res = await staysApi.createPreapproval({
        listing_id: listingId,
        guest_id: peerId,
        check_in: preCheckIn,
        check_out: preCheckOut,
        guests: preGuests,
        offer_price: Number(prePrice),
        message: preMessage.trim() || undefined,
      });
      setPreapproval(res.data);
      setPreFormOpen(false);
      setPreNote(m.inquiry.preapproveSent);
      setPreMessage('');
      // refresh thread for system message
      if (peerId) {
        const thread = await staysApi.getMessages(listingId, peerId);
        setMessages(Array.isArray(thread.data) ? thread.data : []);
      }
    } catch (e: unknown) {
      setPreNote(e instanceof Error ? e.message : m.inquiry.preapproveFailed);
    } finally {
      setPreSaving(false);
    }
  };

  const loadInbox = () =>
    staysApi
      .messageInbox()
      .then((r) => setThreads(Array.isArray(r.data) ? r.data : []))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    loadInbox().finally(() => setLoading(false));
  }, [user?.id]);

  // Inbox realtime (short poll)
  useEffect(() => {
    if (!user?.id) return;
    const id = window.setInterval(() => {
      void loadInbox();
    }, INBOX_POLL_MS);
    return () => window.clearInterval(id);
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
      setPeerTyping(false);
      return;
    }
    let cancelled = false;
    staysApi
      .getMessages(listingId, peerId ?? undefined)
      .then((r) => {
        if (cancelled) return;
        const list = Array.isArray(r.data) ? r.data : [];
        setMessages(list);
        lastMsgIdRef.current = list.length ? list[list.length - 1]!.id : 0;
        if (r.listing) setListingMeta(r.listing);
        setPeerTyping(Boolean(r.peer_typing));
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, listingId, peerId]);

  // Thread realtime + typing (short poll — assessment-friendly stand-in for WS/Pusher)
  useEffect(() => {
    if (!user?.id || !listingId || !peerId) return;
    let ticks = 0;
    const tick = async () => {
      try {
        ticks += 1;
        const lastId = lastMsgIdRef.current;
        const r = await staysApi.getMessages(listingId, peerId, lastId || undefined);
        setPeerTyping(Boolean(r.peer_typing));
        if (Array.isArray(r.data) && r.data.length) {
          setMessages((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            const add = r.data.filter((x) => !seen.has(x.id));
            if (!add.length) return prev;
            const next = [...prev, ...add];
            lastMsgIdRef.current = next[next.length - 1]!.id;
            return next;
          });
        } else if (!lastId) {
          const full = await staysApi.getMessages(listingId, peerId);
          if (Array.isArray(full.data)) {
            setMessages(full.data);
            lastMsgIdRef.current = full.data.length ? full.data[full.data.length - 1]!.id : 0;
          }
        } else if (ticks % 4 === 0) {
          // Refresh read receipts periodically
          const full = await staysApi.getMessages(listingId, peerId);
          if (Array.isArray(full.data)) {
            setMessages(full.data);
            lastMsgIdRef.current = full.data.length ? full.data[full.data.length - 1]!.id : 0;
          }
        }
      } catch {
        /* ignore poll errors */
      }
    };
    const id = window.setInterval(() => {
      void tick();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [user?.id, listingId, peerId]);

  useEffect(() => {
    if (!user?.id || !listingId || !peerId) return;
    staysApi
      .markMessagesRead(listingId, peerId)
      .then(() => {
        setThreads((prev) =>
          prev.map((th) =>
            th.listing_id === listingId && Number(th.other_user_id) === peerId
              ? { ...th, unread_count: 0 }
              : th,
          ),
        );
        refreshBadges();
      })
      .catch(() => {});
    staysApi.markNotificationsReadByType('message', { listingId }).catch(() => {});
  }, [user?.id, listingId, peerId, messages.length]);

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
    if (!el || !stickBottom.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, listingId, peerId, peerTyping]);

  function onBubblesScroll() {
    const el = bubblesRef.current;
    if (!el) return;
    stickBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  function pulseTyping() {
    if (!listingId || !peerId) return;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      void staysApi.sendTyping(listingId, peerId).catch(() => {});
    }, 280);
  }

  function onPickFile(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(m.messages.attachImagesOnly);
      return;
    }
    if (file.size > MAX_ATTACH_BYTES) {
      setError(m.messages.attachTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : null;
      setAttachment(url);
      setError(null);
    };
    reader.readAsDataURL(file);
  }

  async function send() {
    if (!user || !listingId) return;
    const text = body.trim();
    if (!text && !attachment) return;
    setSending(true);
    setError(null);
    setRateWarn(null);
    try {
      if (isListingHost) {
        if (!peerId) throw new Error(m.messages.peerMissing);
        await staysApi.replyMessage(listingId, peerId, text, attachment);
      } else {
        await staysApi.sendMessage(listingId, text, attachment);
      }
      setBody('');
      setAttachment(null);
      const r = await staysApi.getMessages(listingId, peerId ?? undefined);
      const list = Array.isArray(r.data) ? r.data : [];
      setMessages(list);
      lastMsgIdRef.current = list.length ? list[list.length - 1]!.id : 0;
      if (r.listing) setListingMeta(r.listing);
      await loadInbox();
      refreshBadges();
    } catch (e) {
      const err = e as Error & { code?: string; retry_after_sec?: number };
      if (err.code === 'RATE_LIMIT') {
        setRateWarn(
          t(m.messages.rateLimitWarn, { seconds: err.retry_after_sec ?? 30 }),
        );
      } else {
        setError(err instanceof Error ? err.message : String(e));
      }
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
            const unread = Number(th.unread_count ?? 0) > 0;
            const preview =
              th.last_message_kind === 'system'
                ? systemLabel(
                    { system_code: th.last_system_code, body: th.last_body },
                    m.messages,
                  )
                : th.last_body;
            return (
              <button
                key={`${th.listing_id}-${th.other_user_id}`}
                type="button"
                className={`zw-messages__thread${selected ? ' is-active' : ''}${unread ? ' is-unread' : ''}`}
                onClick={() => {
                  const next = new URLSearchParams();
                  next.set('listing', String(th.listing_id));
                  next.set('guest', String(th.other_user_id));
                  setParams(next);
                }}
              >
                <span className="zw-messages__avatars">
                  {th.other_user_avatar ? (
                    <img src={th.other_user_avatar} alt="" className="zw-messages__avatar" />
                  ) : (
                    <span className="zw-messages__avatar zw-messages__avatar--fallback" aria-hidden>
                      {initials(th.other_user_name)}
                    </span>
                  )}
                  {th.listing_photo ? (
                    <ListingPhoto src={th.listing_photo} alt="" className="zw-messages__listing-chip" />
                  ) : (
                    <span className="zw-messages__listing-chip zw-messages__listing-chip--empty" />
                  )}
                </span>
                <span className="zw-messages__meta">
                  <span className="zw-messages__meta-top">
                    <strong>{th.other_user_name || m.messages.userFallback}</strong>
                    <time className="zw-messages__thread-time" dateTime={th.last_at}>
                      {formatThreadTime(th.last_at, locale)}
                    </time>
                  </span>
                  <span className="muted zw-messages__listing-label">
                    {th.listing_title || m.messages.listing}
                    {th.is_inquiry ? (
                      <span className="zw-status-chip zw-status-chip--pending" style={{ marginInlineStart: 6, fontSize: 11 }}>
                        {m.inquiry.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="zw-messages__preview-row">
                    <span className="zw-messages__preview">{preview}</span>
                    {unread ? <span className="zw-messages__unread-dot" aria-label={m.messages.unread} /> : null}
                  </span>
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
                <div className="zw-messages__pane-head-row">
                  {peerAvatar ? (
                    <img src={peerAvatar} alt="" className="zw-messages__avatar zw-messages__avatar--sm" />
                  ) : (
                    <span className="zw-messages__avatar zw-messages__avatar--sm zw-messages__avatar--fallback" aria-hidden>
                      {initials(peerName)}
                    </span>
                  )}
                  <div>
                    <strong>{peerName}</strong>
                    <Link to={`/listing/${listingId}`} className="muted zw-messages__listing-link">
                      {listingTitle || m.messages.listing}
                    </Link>
                  </div>
                </div>
              </header>
              {bookingCtx && bookingLink && (
                <Link to={bookingLink} className="zw-booking-context">
                  {bookingCtx.listing_photo ? (
                    <ListingPhoto src={bookingCtx.listing_photo} alt="" className="zw-booking-context__photo" />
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
                <div className="zw-messages__preapprove">
                  <p className="zw-demo-banner zw-messages__inquiry-banner" role="status">
                    {m.inquiry.hostThreadBanner}
                  </p>
                  {preapproval ? (
                    <p className="zw-messages__preapprove-active" role="status">
                      {t(m.inquiry.preapproveActive, {
                        price: Number(preapproval.offer_price).toLocaleString(
                          locale === 'fa' ? 'fa-IR' : 'en-US',
                        ),
                        until: formatJalaliDateTime(preapproval.expires_at),
                      })}
                    </p>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setPreFormOpen((o) => !o)}
                      >
                        {m.inquiry.preapproveTitle}
                      </button>
                      {preFormOpen && (
                        <form
                          className="zw-messages__preapprove-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void submitPreapproval();
                          }}
                        >
                          <p className="muted">{m.inquiry.preapproveHint}</p>
                          <label>
                            {m.inquiry.preapproveCheckIn}
                            <input
                              type="date"
                              required
                              value={preCheckIn}
                              onChange={(e) => setPreCheckIn(e.target.value)}
                            />
                          </label>
                          <label>
                            {m.inquiry.preapproveCheckOut}
                            <input
                              type="date"
                              required
                              value={preCheckOut}
                              onChange={(e) => setPreCheckOut(e.target.value)}
                            />
                          </label>
                          <label>
                            {m.inquiry.preapproveGuests}
                            <input
                              type="number"
                              min={1}
                              max={16}
                              value={preGuests}
                              onChange={(e) => setPreGuests(Number(e.target.value) || 1)}
                            />
                          </label>
                          <label>
                            {m.inquiry.preapprovePrice}
                            <input
                              type="number"
                              min={1}
                              required
                              value={prePrice}
                              onChange={(e) => setPrePrice(e.target.value)}
                            />
                          </label>
                          <label>
                            {m.inquiry.preapproveMessage}
                            <textarea
                              rows={2}
                              value={preMessage}
                              onChange={(e) => setPreMessage(e.target.value)}
                            />
                          </label>
                          <button type="submit" className="btn btn-primary btn-sm" disabled={preSaving}>
                            {preSaving ? m.inquiry.preapproveSending : m.inquiry.preapproveSend}
                          </button>
                        </form>
                      )}
                    </>
                  )}
                  {preNote && <p className="muted">{preNote}</p>}
                </div>
              )}
              {listingId && !bookingCtx && !isListingHost && preapproval && (
                <div className="zw-messages__preapprove-guest">
                  <p>
                    {t(m.inquiry.preapproveActive, {
                      price: Number(preapproval.offer_price).toLocaleString(
                        locale === 'fa' ? 'fa-IR' : 'en-US',
                      ),
                      until: formatJalaliDateTime(preapproval.expires_at),
                    })}
                  </p>
                  <Link
                    className="btn btn-primary btn-sm"
                    to={`/listing/${listingId}?check_in=${preapproval.check_in}&check_out=${preapproval.check_out}&guests=${preapproval.guests}`}
                  >
                    {m.inquiry.preapproveBookCta}
                  </Link>
                </div>
              )}
              <div className="zw-messages__bubbles" ref={bubblesRef} onScroll={onBubblesScroll}>
                {messages.length === 0 ? (
                  <p className="muted zw-messages__empty-thread">{m.inquiry.emptyThread}</p>
                ) : (
                  messages.map((msg) => {
                    if (msg.message_kind === 'system') {
                      return (
                        <div key={msg.id} className="zw-messages__system" role="status">
                          <span>{systemLabel(msg, m.messages)}</span>
                        </div>
                      );
                    }
                    const mine = Number(msg.sender_id) === Number(user.id);
                    const read = Boolean(msg.read_at);
                    return (
                      <div key={msg.id} className={`zw-messages__bubble${mine ? ' is-mine' : ''}`}>
                        {msg.attachment_url ? (
                          <a
                            href={msg.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            className="zw-messages__attach-preview"
                          >
                            <img src={msg.attachment_url} alt="" />
                          </a>
                        ) : null}
                        {msg.body && !(msg.attachment_url && msg.body === '📷 Photo') ? (
                          <p>{msg.body}</p>
                        ) : null}
                        <span className="zw-messages__meta-line">
                          <time className="zw-messages__time" dateTime={msg.created_at}>
                            {formatJalaliDateTime(msg.created_at)}
                          </time>
                          {mine ? (
                            <span className={`zw-messages__receipt${read ? ' is-read' : ''}`} title={read ? m.messages.read : m.messages.sent}>
                              {read ? <CheckCheck size={14} strokeWidth={2.25} aria-hidden /> : <Check size={14} strokeWidth={2.25} aria-hidden />}
                            </span>
                          ) : null}
                        </span>
                      </div>
                    );
                  })
                )}
                {peerTyping ? (
                  <p className="zw-messages__typing" role="status">
                    {t(m.messages.typing, { name: peerName })}
                  </p>
                ) : null}
              </div>
              {rateWarn ? (
                <p className="zw-messages__rate-warn" role="alert">
                  {rateWarn}
                </p>
              ) : null}
              {attachment ? (
                <div className="zw-messages__attach-bar">
                  <img src={attachment} alt="" />
                  <button type="button" className="btn btn-ghost" onClick={() => setAttachment(null)}>
                    {m.messages.removeAttach}
                  </button>
                </div>
              ) : null}
              <form
                className="zw-messages__composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    onPickFile(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  className="zw-messages__attach-btn"
                  aria-label={m.messages.attach}
                  onClick={() => fileRef.current?.click()}
                  disabled={sending}
                >
                  <ImagePlus size={20} strokeWidth={1.75} />
                </button>
                <textarea
                  className="input zw-messages__input"
                  value={body}
                  rows={1}
                  onChange={(e) => {
                    setBody(e.target.value);
                    pulseTyping();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  placeholder={m.messages.placeholder}
                  aria-label={m.messages.placeholder}
                />
                <button
                  type="submit"
                  className="btn btn-primary zw-messages__send"
                  disabled={sending || (!body.trim() && !attachment) || (isListingHost && !peerId)}
                  aria-label={m.messages.send}
                >
                  <Send size={18} strokeWidth={2} />
                  <span>{m.messages.send}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
