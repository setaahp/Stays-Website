import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type Booking, type Listing } from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { formatJalaliDateTime, formatJalaliRange } from '../utils/jalaali';
import { BookingLifecycleActions } from '../components/BookingLifecycleActions';
import { HostNav } from '../components/HostNav';
import {
  bookingStatusLabel,
  bookingStatusTone,
  canCheckOutBooking,
  canLeaveReview,
  isDecidedHostStatus,
  isPendingHostDecision,
  isTerminalBookingStatus,
} from '../utils/bookingStatusLabel';

function isDemoAdmin(email?: string | null): boolean {
  const e = (email || '').toLowerCase();
  return e.includes('admin') || e === 'host@test.stays.sandbox' || e === 'host@stays.demo';
}

export { HostListingWizard as HostNewListingPage } from './HostListingWizard';

function isAwaitingApproval(status: string): boolean {
  return isPendingHostDecision(status);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function isCurrentStay(b: Booking): boolean {
  const s = b.status.toLowerCase();
  if (s === 'checked_in' || s === 'in_stay' || canCheckOutBooking(b.status)) return true;
  const today = todayIso();
  const checkIn = String(b.check_in).slice(0, 10);
  const checkOut = String(b.check_out).slice(0, 10);
  return (s === 'confirmed' || s === 'paid') && checkIn <= today && today < checkOut;
}

function isUpcomingStay(b: Booking): boolean {
  if (isAwaitingApproval(b.status) || isTerminalBookingStatus(b.status) || isCurrentStay(b)) {
    return false;
  }
  const s = b.status.toLowerCase();
  if (!['confirmed', 'paid', 'waiting_for_payment'].includes(s)) return false;
  return String(b.check_in).slice(0, 10) >= todayIso();
}

function isHistoryStay(b: Booking): boolean {
  const s = b.status.toLowerCase();
  if (isTerminalBookingStatus(b.status) || s === 'checked_out' || s === 'completed') return true;
  if (isAwaitingApproval(b.status) || isCurrentStay(b) || isUpcomingStay(b)) return false;
  return String(b.check_out).slice(0, 10) < todayIso();
}

type DeclineReason = 'dates_unavailable' | 'not_a_good_fit' | 'other';

function respondCountdown(
  deadline: string | null | undefined,
  labels: { hoursLeft: string; underHour: string },
): { text: string; urgent: boolean } | null {
  if (!deadline) return null;
  const ms = new Date(deadline).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) {
    return { text: labels.underHour.replace('{{mins}}', '0'), urgent: true };
  }
  const hours = ms / (1000 * 60 * 60);
  const urgent = hours < 6;
  if (hours < 1) {
    const mins = Math.max(1, Math.ceil(ms / 60000));
    return { text: labels.underHour.replace('{{mins}}', String(mins)), urgent: true };
  }
  const rounded = Math.ceil(hours);
  return { text: labels.hoursLeft.replace('{{hours}}', String(rounded)), urgent };
}

function formatSessionLine(startsAt: string | null | undefined): string | null {
  if (!startsAt) return null;
  return formatJalaliDateTime(startsAt);
}

function bookingSummaryLine(b: Booking): string {
  const when =
    formatSessionLine(b.session_starts_at) ??
    formatJalaliRange(b.check_in, b.check_out);
  return `${when} · ${b.guests.toLocaleString('fa-IR')} مهمان · ${Number(b.total_price).toLocaleString('fa-IR')} تومان`;
}

export function HostListingsPage() {
  const { user } = useAuth();
  const { m } = useI18n();
  const [listings, setListings] = useState<Listing[]>([]);
  const [drafts, setDrafts] = useState<Awaited<ReturnType<typeof staysApi.myDrafts>>['data']>([]);
  const [reviews, setReviews] = useState<Awaited<ReturnType<typeof staysApi.hostReviews>>['data']>([]);
  const [platformInstant, setPlatformInstant] = useState(true);
  const [platformSaving, setPlatformSaving] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [replyId, setReplyId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  const isAdmin = isDemoAdmin(user?.email);

  const reload = () => {
    if (!user) return;
    staysApi.myListings().then((r) =>
      setListings(r.data.filter((l) => l.listing_status !== 'draft' && l.listing_status !== 'deleted')),
    );
    staysApi.myDrafts().then((r) => setDrafts(r.data));
    staysApi.hostReviews().then((r) => setReviews(r.data)).catch(() => setReviews([]));
    staysApi.getPlatformSettings().then((r) => setPlatformInstant(r.data.instant_book_global)).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, [user]);

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">وارد شو</Link>
      </div>
    );
  }

  async function saveEdit(id: number) {
    await staysApi.updateListing(id, {
      title: editTitle,
      price_per_night: Number(editPrice) || undefined,
    });
    setEditId(null);
    reload();
  }

  async function sendReply(id: number) {
    if (!replyText.trim()) return;
    await staysApi.hostReviewReply(id, replyText.trim());
    setReplyId(null);
    setReplyText('');
    reload();
  }

  async function setListingInstantBook(id: number, instant_book: boolean) {
    if (!platformInstant) return;
    await staysApi.updateListing(id, { instant_book });
    reload();
  }

  async function togglePlatformInstant() {
    if (!isAdmin) return;
    setPlatformSaving(true);
    try {
      const next = !platformInstant;
      await staysApi.updatePlatformSettings(next);
      setPlatformInstant(next);
    } finally {
      setPlatformSaving(false);
    }
  }

  return (
    <div className="container page">
      <HostNav />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h1>آگهی‌های تو</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/host/earnings" className="btn btn-outline btn-sm">
            تحلیل مالی
          </Link>
          <Link to="/host/new-listing?demo=1" className="btn btn-primary">
            + جدید
          </Link>
        </div>
      </div>

      {!platformInstant && (
        <p className="zw-demo-banner" style={{ marginBottom: 16 }}>
          {m.instantBook.platformOff}
        </p>
      )}
      {isAdmin && (
        <label className="zw-settings__row" style={{ marginBottom: 16, maxWidth: 480 }}>
          <input
            type="checkbox"
            checked={platformInstant}
            disabled={platformSaving}
            onChange={() => void togglePlatformInstant()}
          />
          {m.instantBook.platformToggle}
        </label>
      )}

      {drafts.length > 0 && (
        <>
          <h2>پیش‌نویس‌ها</h2>
          <ul>
            {drafts.map((l) => (
              <li key={l.id}>
                <Link to={`/host/new-listing?step=offering&draftId=${l.id}`}>
                  {l.title || 'پیش‌نویس بدون عنوان'}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <ul>
        {listings.map((l) => (
          <li key={l.id} style={{ marginBottom: 16 }}>
            {editId === l.id ? (
              <div style={{ display: 'grid', gap: 8, maxWidth: 420 }}>
                <input className="input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                <input className="input" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void saveEdit(l.id)}>
                    ذخیره
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditId(null)}>
                    انصراف
                  </button>
                </div>
              </div>
            ) : (
              <>
                <strong>{l.title}</strong> — {l.city} · {Number(l.price_per_night).toLocaleString('fa-IR')} تومان/شب ·{' '}
                {l.cancellation_policy}{' '}
                <div className="zw-instant-book" style={{ marginTop: 8, marginBottom: 8 }}>
                  <span className="muted">{m.instantBook.title}: </span>
                  <label className="zw-instant-book__option">
                    <input
                      type="radio"
                      name={`instant-${l.id}`}
                      checked={!!l.instant_book}
                      disabled={!platformInstant}
                      onChange={() => void setListingInstantBook(l.id, true)}
                    />
                    {m.instantBook.on}
                  </label>
                  <label className="zw-instant-book__option">
                    <input
                      type="radio"
                      name={`instant-${l.id}`}
                      checked={!l.instant_book}
                      disabled={!platformInstant}
                      onChange={() => void setListingInstantBook(l.id, false)}
                    />
                    {m.instantBook.off}
                  </label>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setEditId(l.id);
                    setEditTitle(l.title);
                    setEditPrice(String(l.price_per_night));
                  }}
                >
                  ویرایش
                </button>{' '}
                <Link to={`/listing/${l.id}`}>مشاهده</Link>{' '}
                <Link to={`/host/listings/${l.id}/calendar`}>تقویم</Link>
              </>
            )}
          </li>
        ))}
      </ul>

      <h2 style={{ marginTop: 32 }}>نظر مهمان‌ها</h2>
      {reviews.length === 0 && <p className="muted">هنوز نظری نیست.</p>}
      <ul>
        {reviews.map((r) => (
          <li key={r.id} style={{ marginBottom: 16 }}>
            <strong>{r.listing_title}</strong>
            {r.pending_reveal ? (
              <p className="muted">{m.reviews.pendingRevealHost}</p>
            ) : (
              <>
                {' '}
                · ★{r.rating} · {r.reviewer_name}
                <p>{r.comment}</p>
                {r.private_feedback?.trim() ? (
                  <p className="muted">
                    {m.reviews.privateFeedbackLabel}: {r.private_feedback}
                  </p>
                ) : null}
                {r.host_reply ? (
                  <p className="muted">پاسخ تو: {r.host_reply}</p>
                ) : replyId === r.id ? (
                  <div style={{ display: 'grid', gap: 8, maxWidth: 420 }}>
                    <textarea className="input" rows={3} value={replyText} onChange={(e) => setReplyText(e.target.value)} />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void sendReply(r.id)}>
                      ارسال پاسخ
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setReplyId(r.id);
                      setReplyText('');
                    }}
                  >
                    پاسخ عمومی
                  </button>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HostReservationsPage() {
  const { m, locale } = useI18n();
  const { user } = useAuth();
  const [rows, setRows] = useState<Booking[]>([]);
  const [acting, setActing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'upcoming' | 'requests' | 'current' | 'history'>('requests');
  const [declineId, setDeclineId] = useState<number | null>(null);
  const [declineReason, setDeclineReason] = useState<DeclineReason | ''>('');
  const [tick, setTick] = useState(0);

  const reload = () => {
    if (!user) return;
    staysApi.hostReservations().then((r) => setRows(r.data));
  };

  useEffect(() => {
    reload();
  }, [user]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const timer = window.setTimeout(() => {
      staysApi
        .markNotificationsReadByType('booking')
        .then(() => window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED)))
        .catch(() => {});
    }, 800);
    return () => window.clearTimeout(timer);
  }, [user?.id]);

  const decide = async (
    id: number,
    action: 'approve' | 'reject',
    opts?: { reason?: DeclineReason; note?: string },
  ) => {
    setActing(id);
    setError(null);
    try {
      const res = await staysApi.respondToBooking(
        id,
        action === 'approve' ? 'accept' : 'reject',
        action === 'reject' ? { reason: opts?.reason, note: opts?.note } : undefined,
      );
      const updated = res.data;
      if (Number(updated.id) !== id) {
        setRows((prev) =>
          prev
            .filter((b) => b.id !== id)
            .map((b) => (b.id === updated.id ? { ...b, ...updated } : b)),
        );
      } else {
        setRows((prev) => prev.map((b) => (b.id === id ? { ...b, ...updated, status: updated.status } : b)));
      }
      setDeclineId(null);
      setDeclineReason('');
      window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'عملیات ناموفق بود');
      await reload();
    } finally {
      setActing(null);
    }
  };

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">وارد شو</Link>
      </div>
    );
  }

  void tick;
  const requests = rows.filter((b) => isAwaitingApproval(b.status));
  const current = rows.filter((b) => isCurrentStay(b));
  const upcoming = rows.filter((b) => isUpcomingStay(b));
  const history = rows.filter((b) => isHistoryStay(b));
  const visible =
    tab === 'requests' ? requests : tab === 'current' ? current : tab === 'upcoming' ? upcoming : history;
  const statusDict = m.profile.status as Record<string, string>;
  const countdownLabels = {
    hoursLeft: m.reservations.countdownHours,
    underHour: m.reservations.countdownMins,
  };

  return (
    <div className="container page zw-host-res">
      <HostNav />

      <header className="zw-host-res__hero">
        <p className="zw-host-res__eyebrow">{m.reservations.eyebrow}</p>
        <h1>{m.reservations.title}</h1>
        <p className="zw-host-res__subtitle">{m.reservations.subtitle}</p>
      </header>

      {error && <p className="error zw-host-res__error">{error}</p>}

      <div className="zw-host-res__tabs" role="tablist" aria-label={m.reservations.title}>
        {(
          [
            ['upcoming', m.reservations.upcomingTab, upcoming.length],
            ['requests', m.reservations.requestsTab, requests.length],
            ['current', m.reservations.currentTab, current.length],
            ['history', m.reservations.historyTab, history.length],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`zw-host-res__tab${tab === key ? ' is-active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
            <span className="zw-host-res__tab-count">
              {count.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}
            </span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="zw-host-res__empty">
          <strong>{tab === 'requests' ? m.reservations.noPending : m.reservations.noInQueue}</strong>
          <p className="muted">{m.reservations.emptyHint}</p>
          <Link to="/host/listings" className="btn btn-outline btn-sm">
            {m.hostDash.backDashboard}
          </Link>
        </div>
      ) : (
        <ul className="zw-host-res__list">
          {visible.map((b) => {
            const isPending = isAwaitingApproval(b.status);
            const decided = isDecidedHostStatus(b.status);
            const busy = acting === b.id;
            const tone = bookingStatusTone(b.status);
            const initial = (b.guest_name || 'م').trim().charAt(0);
            const msgPreview = (b.message_to_host || '').trim();
            const countdown = isPending
              ? respondCountdown(b.approval_deadline, countdownLabels)
              : null;
            const declining = declineId === b.id;
            const canReviewGuest = canLeaveReview(
              b.status,
              b.booking_kind ?? b.offering_type,
              b.check_out,
            );

            return (
              <li key={b.id} className={`zw-host-res__card${isPending ? ' is-pending' : ''}`}>
                <Link to={`/host/bookings/${b.id}`} className="zw-host-res__card-main">
                  <div className="zw-host-res__media" aria-hidden>
                    {b.guest_avatar_url ? (
                      <img src={b.guest_avatar_url} alt="" />
                    ) : (
                      <span className="zw-host-res__avatar">{initial}</span>
                    )}
                  </div>
                  <div className="zw-host-res__body">
                    <div className="zw-host-res__top">
                      <strong>{b.guest_name || m.reservations.guestFallback}</strong>
                      <span className={`zw-status-chip zw-status-chip--${tone}`}>
                        {bookingStatusLabel(b.status, statusDict)}
                      </span>
                      {countdown && (
                        <span
                          className={`zw-host-res__countdown${countdown.urgent ? ' is-urgent' : ''}`}
                        >
                          {countdown.text}
                        </span>
                      )}
                      {b.amends_booking_id && (
                        <span className="zw-status-chip zw-status-chip--pending">
                          {m.tripChange.hostBadge}
                          {b.change_kind === 'extend'
                            ? ` · ${m.tripChange.extend}`
                            : b.change_kind === 'shorten'
                              ? ` · ${m.tripChange.shorten}`
                              : ` · ${m.tripChange.changeDates}`}
                        </span>
                      )}
                    </div>
                    <p className="zw-host-res__listing-line muted">{b.listing_title}</p>
                    <p className="zw-host-res__summary">{bookingSummaryLine(b)}</p>
                    {msgPreview ? (
                      <p className="zw-host-res__msg-preview">“{msgPreview.slice(0, 140)}{msgPreview.length > 140 ? '…' : ''}”</p>
                    ) : null}
                    {b.service_address && (
                      <p className="muted zw-host-res__extra">
                        {m.reservations.addressLabel}: {b.service_address}
                        {b.service_type ? ` · ${b.service_type}` : ''}
                      </p>
                    )}
                    {isPending && <p className="zw-host-res__pending-hint">{m.reservations.pendingLine}</p>}
                    {decided && !isPending && (
                      <p className="muted zw-host-res__decided">{m.reservations.decided}</p>
                    )}
                  </div>
                </Link>
                {isPending && (
                  <div className="zw-host-res__actions">
                    {!declining ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary zw-host-res__approve"
                          disabled={busy}
                          onClick={() => void decide(b.id, 'approve')}
                        >
                          {busy ? '…' : m.reservations.approve}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline zw-host-res__reject"
                          disabled={busy}
                          onClick={() => {
                            setDeclineId(b.id);
                            setDeclineReason('');
                          }}
                        >
                          {m.reservations.reject}
                        </button>
                      </>
                    ) : (
                      <div className="zw-host-res__decline-panel">
                        <label className="zw-host-res__decline-label" htmlFor={`decline-${b.id}`}>
                          {m.reservations.declineReasonLabel}
                        </label>
                        <select
                          id={`decline-${b.id}`}
                          className="zw-host-res__decline-select"
                          value={declineReason}
                          onChange={(e) => setDeclineReason(e.target.value as DeclineReason | '')}
                          required
                        >
                          <option value="">{m.reservations.declineReasonPlaceholder}</option>
                          <option value="dates_unavailable">{m.reservations.declineDates}</option>
                          <option value="not_a_good_fit">{m.reservations.declineFit}</option>
                          <option value="other">{m.reservations.declineOther}</option>
                        </select>
                        <div className="zw-host-res__decline-btns">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busy}
                            onClick={() => {
                              setDeclineId(null);
                              setDeclineReason('');
                            }}
                          >
                            {m.reservations.declineCancel}
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy || !declineReason}
                            onClick={() =>
                              void decide(b.id, 'reject', {
                                reason: declineReason as DeclineReason,
                              })
                            }
                          >
                            {busy ? '…' : m.reservations.declineConfirm}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {!isPending && (
                  <div className="zw-host-res__actions" style={{ paddingInline: 12, paddingBottom: 12 }}>
                    <BookingLifecycleActions
                      booking={b}
                      compact
                      role="host"
                      onUpdated={(updated) => {
                        setRows((prev) =>
                          prev.map((row) =>
                            row.id === updated.id
                              ? {
                                  ...row,
                                  ...updated,
                                  host_id: updated.host_id ?? row.host_id,
                                  listing_title: updated.listing_title ?? row.listing_title,
                                  guest_name: updated.guest_name ?? row.guest_name,
                                  guest_avatar_url: updated.guest_avatar_url ?? row.guest_avatar_url,
                                }
                              : row,
                          ),
                        );
                      }}
                    />
                    {tab === 'history' && canReviewGuest && (
                      <Link
                        to={`/host/bookings/${b.id}?review=1`}
                        className="btn btn-primary btn-sm"
                      >
                        {m.reviews.hostReviewTitle}
                      </Link>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function HostSessionsPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Awaited<ReturnType<typeof staysApi.hostSessions>>['data']>([]);
  const [listings, setListings] = useState<Awaited<ReturnType<typeof staysApi.myListings>>['data']>([]);
  const [listingId, setListingId] = useState<number | ''>('');
  const [label, setLabel] = useState('جلسهٔ صبح');
  const [startsAt, setStartsAt] = useState('');
  const [capacity, setCapacity] = useState(8);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = () => {
    staysApi.hostSessions('experience').then((r) => setSessions(r.data));
    staysApi.myListings().then((r) => {
      const exp = r.data.filter((l) => l.offering_type === 'experience');
      setListings(exp);
      if (!listingId && exp[0]) setListingId(exp[0].id);
    });
  };

  useEffect(() => {
    if (!user) return;
    reload();
  }, [user]);

  const addSession = async () => {
    if (!listingId || !startsAt) return;
    setSaving(true);
    setError(null);
    try {
      const start = new Date(startsAt);
      const end = new Date(start);
      end.setHours(end.getHours() + 3);
      await staysApi.createListingSession(Number(listingId), {
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        capacity,
        label,
      });
      setStartsAt('');
      reload();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'افزودن جلسه ناموفق بود');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">وارد شو</Link>
      </div>
    );
  }

  return (
    <div className="container page detail-page">
      <h1>مدیریت جلسات</h1>
      <p className="muted">زمان‌بندی و ظرفیت تجربه‌ها را مدیریت کن.</p>

      {listings.length > 0 && (
        <div className="card" style={{ padding: 16, marginBottom: 24 }}>
          <h2>افزودن جلسه</h2>
          <div style={{ display: 'grid', gap: 12, maxWidth: 480 }}>
            <label>
              تجربه
              <select className="input" value={listingId} onChange={(e) => setListingId(Number(e.target.value))}>
                {listings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              برچسب
              <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} />
            </label>
            <label>
              زمان شروع
              <input
                className="input"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </label>
            <label>
              حداکثر ظرفیت
              <input
                className="input"
                type="number"
                min={1}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
              />
            </label>
            {error && <p className="error">{error}</p>}
            <button type="button" className="btn btn-primary" disabled={saving} onClick={addSession}>
              {saving ? 'در حال ذخیره…' : 'افزودن جلسه'}
            </button>
          </div>
        </div>
      )}

      {sessions.length === 0 ? (
        <p className="muted">جلسه‌ای نیست. اول یک تجربه منتشر کن.</p>
      ) : (
        <table className="session-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th align="right">تجربه</th>
              <th align="right">جلسه</th>
              <th align="right">زمان</th>
              <th align="right">ظرفیت</th>
              <th align="right">وضعیت</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id} style={{ borderTop: '1px solid var(--border)' }}>
                <td>{s.listing_title}</td>
                <td>{s.label}</td>
                <td>{formatSessionLine(s.starts_at)}</td>
                <td>
                  {s.spots_booked.toLocaleString('fa-IR')}/{s.capacity.toLocaleString('fa-IR')} رزرو (
                  {s.spots_left.toLocaleString('fa-IR')} باقی)
                </td>
                <td>{s.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
