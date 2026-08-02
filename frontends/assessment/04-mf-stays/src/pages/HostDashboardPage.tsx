import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type Booking, type Listing } from '../api/client';
import { HostNav } from '../components/HostNav';
import { HostAnalyticsPanel } from '../components/HostAnalyticsPanel';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/PageState';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { bookingStatusLabel, bookingStatusTone } from '../utils/bookingStatusLabel';
import { formatJalaliRange } from '../utils/jalaali';

const HOST_FEE_RATE = 0.12;

function isDemoAdmin(email?: string | null): boolean {
  const e = (email || '').toLowerCase();
  return e.includes('admin') || e === 'host@test.stays.sandbox' || e === 'host@stays.demo';
}

function isAwaitingApproval(status: string): boolean {
  return (
    status === 'pending' ||
    status === 'pending_approval' ||
    status === 'waiting_for_host_approval' ||
    status === 'request_submitted'
  );
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isThisMonth(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

function formatToman(n: number): string {
  return `${n.toLocaleString('fa-IR')} تومان`;
}

function guestInitial(name?: string): string {
  const t = (name || 'م').trim();
  return t.charAt(0);
}

function ListingsSection({
  listings,
  drafts,
  reviews,
  platformInstant,
  isAdmin,
  onReload,
  onPlatformToggle,
}: {
  listings: Listing[];
  drafts: Listing[];
  reviews: Awaited<ReturnType<typeof staysApi.hostReviews>>['data'];
  platformInstant: boolean;
  isAdmin: boolean;
  onReload: () => void;
  onPlatformToggle: () => void;
}) {
  const { m } = useI18n();
  const { showToast } = useToast();
  const [editId, setEditId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [replyId, setReplyId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  async function saveEdit(id: number) {
    try {
      await staysApi.updateListing(id, {
        title: editTitle,
        price_per_night: Number(editPrice) || undefined,
      });
      setEditId(null);
      showToast('آگهی ذخیره شد', 'success');
      onReload();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'خطا', 'error');
    }
  }

  async function sendReply(id: number) {
    if (!replyText.trim()) return;
    try {
      await staysApi.hostReviewReply(id, replyText.trim());
      setReplyId(null);
      setReplyText('');
      showToast('پاسخ ثبت شد', 'success');
      onReload();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'خطا', 'error');
    }
  }

  async function setListingInstantBook(id: number, instant_book: boolean) {
    if (!platformInstant) return;
    try {
      await staysApi.updateListing(id, { instant_book });
      showToast(m.instantBook.title, 'success');
      onReload();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'خطا', 'error');
    }
  }

  async function unpublishListing(id: number) {
    if (!window.confirm(m.hostListings.confirmUnpublish)) return;
    try {
      await staysApi.unpublishListing(id);
      showToast(m.hostListings.unpublishedOk, 'success');
      onReload();
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.hostListings.actionFailed, 'error');
    }
  }

  async function republishListing(id: number) {
    if (!window.confirm(m.hostListings.confirmRepublish)) return;
    try {
      await staysApi.publishListing(id);
      showToast(m.hostListings.republishedOk, 'success');
      onReload();
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.hostListings.actionFailed, 'error');
    }
  }

  async function deleteListing(id: number) {
    if (!window.confirm(m.hostListings.confirmDelete)) return;
    try {
      await staysApi.deleteListing(id);
      showToast(m.hostListings.deletedOk, 'success');
      onReload();
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.hostListings.actionFailed, 'error');
    }
  }

  return (
    <section id="listings-section" className="zw-dash__section">
      <div className="zw-dash__section-head">
        <div>
          <h2>{m.hostDash.listingsSection}</h2>
          <p className="zw-dash__section-lead">{m.hostListings.publicHint}</p>
        </div>
        <Link to="/host/new-listing?demo=1" className="btn btn-primary btn-sm">
          + {m.nav.listPlace}
        </Link>
      </div>

      {!platformInstant && <p className="zw-demo-banner">{m.instantBook.platformOff}</p>}
      {isAdmin && (
        <label className="zw-settings__row zw-dash__admin-row">
          <input type="checkbox" checked={platformInstant} onChange={() => onPlatformToggle()} />
          {m.instantBook.platformToggle}
        </label>
      )}

      {drafts.length > 0 && (
        <div className="zw-dash__drafts">
          <h3 className="zw-dash__subhead">{m.hostDash.drafts}</h3>
          <ul className="zw-dash__draft-list">
            {drafts.map((l) => (
              <li key={l.id}>
                <Link to={`/host/new-listing?step=offering&draftId=${l.id}`} className="zw-dash__draft-link">
                  <span className="zw-dash__draft-badge">پیش‌نویس</span>
                  <span>{l.title || m.hostDash.untitledDraft}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {listings.length === 0 ? (
        <div className="zw-dash__empty-soft">
          <p className="muted">{m.hostDash.noListings}</p>
          <Link to="/host/new-listing?demo=1" className="btn btn-outline btn-sm">
            {m.nav.listPlace}
          </Link>
        </div>
      ) : (
        <ul className="zw-dash__listings">
          {listings.map((l) => {
            const photo = l.photos?.[0];
            const status = l.listing_status || 'published';
            const statusLabel =
              status === 'unpublished'
                ? m.hostListings.statusUnpublished
                : status === 'draft'
                  ? m.hostListings.statusDraft
                  : m.hostListings.statusPublished;
            return (
              <li key={l.id} className="zw-dash__listing-card">
                {editId === l.id ? (
                  <div className="zw-dash__edit">
                    <input className="input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                    <input className="input" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
                    <div className="zw-dash__edit-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void saveEdit(l.id)}>
                        {m.hostDash.save}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditId(null)}>
                        {m.hostDash.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="zw-dash__listing-media" aria-hidden>
                      {photo ? <img src={photo} alt="" /> : <span className="zw-dash__listing-ph" />}
                    </div>
                    <div className="zw-dash__listing-body">
                      <div className="zw-dash__listing-top">
                        <div>
                          <strong>{l.title}</strong>
                          <p className="muted">
                            {statusLabel} · {l.city} · {Number(l.price_per_night).toLocaleString('fa-IR')} تومان/شب
                          </p>
                        </div>
                        <div className="zw-dash__listing-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditId(l.id);
                              setEditTitle(l.title);
                              setEditPrice(String(l.price_per_night));
                            }}
                          >
                            {m.hostDash.edit}
                          </button>
                          <Link to={`/listing/${l.id}`} className="btn btn-ghost btn-sm">
                            {m.hostDash.view}
                          </Link>
                          <Link to={`/host/listings/${l.id}/calendar`} className="btn btn-ghost btn-sm">
                            {m.hostDash.calendar}
                          </Link>
                          {status === 'published' && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => void unpublishListing(l.id)}
                            >
                              {m.hostListings.unpublish}
                            </button>
                          )}
                          {status === 'unpublished' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => void republishListing(l.id)}
                            >
                              {m.hostListings.republish}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => void deleteListing(l.id)}
                          >
                            {m.hostListings.delete}
                          </button>
                        </div>
                      </div>
                      <div className="zw-instant-book">
                        <span className="muted">{m.instantBook.title}</span>
                        <div className="zw-instant-book__options">
                          <label className={`zw-instant-book__chip${l.instant_book ? ' is-on' : ''}`}>
                            <input
                              type="radio"
                              name={`instant-${l.id}`}
                              checked={!!l.instant_book}
                              disabled={!platformInstant}
                              onChange={() => void setListingInstantBook(l.id, true)}
                            />
                            {m.instantBook.on}
                          </label>
                          <label className={`zw-instant-book__chip${!l.instant_book ? ' is-on' : ''}`}>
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
                      </div>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <h3 className="zw-dash__subhead">{m.hostDash.reviewsSection}</h3>
      {reviews.length === 0 ? (
        <p className="muted">{m.hostDash.noReviews}</p>
      ) : (
        <ul className="zw-dash__reviews">
          {reviews.map((r) => (
            <li key={r.id} className="zw-dash__review-card">
              <div className="zw-dash__review-head">
                <strong>{r.listing_title}</strong>
                {!r.pending_reveal ? (
                  <span className="zw-dash__review-rating">★ {r.rating}</span>
                ) : null}
              </div>
              {r.pending_reveal ? (
                <p className="muted">{m.reviews.pendingRevealHost}</p>
              ) : (
                <>
                  <p className="zw-dash__review-meta">{r.reviewer_name}</p>
                  <p className="zw-dash__review-comment">{r.comment}</p>
                  {r.private_feedback?.trim() ? (
                    <p className="muted">
                      {m.reviews.privateFeedbackLabel}: {r.private_feedback}
                    </p>
                  ) : null}
                  {r.host_reply ? (
                    <p className="zw-dash__review-reply">
                      {m.hostDash.yourReply}: {r.host_reply}
                    </p>
                  ) : replyId === r.id ? (
                    <div className="zw-dash__edit">
                      <textarea className="input" rows={3} value={replyText} onChange={(e) => setReplyText(e.target.value)} />
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void sendReply(r.id)}>
                        {m.hostDash.sendReply}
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
                      {m.hostDash.publicReply}
                    </button>
                  )}
                </>
              )}
              {r.moderation_status && r.moderation_status !== 'published' && (
                <p className="muted" style={{ marginTop: 8 }}>
                  {m.reviews.moderationStatus}: {r.moderation_status}
                </p>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                {r.moderation_status !== 'hidden' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      void staysApi.moderateReview(r.id, { action: 'hide' }).then(() => onReload())
                    }
                  >
                    {m.reviews.hideReview}
                  </button>
                )}
                {r.moderation_status !== 'published' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      void staysApi
                        .moderateReview(r.id, { action: 'publish' })
                        .then(() => onReload())
                    }
                  >
                    {m.reviews.publishReview}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function HostDashboardPage() {
  const { user } = useAuth();
  const { m } = useI18n();
  const { showToast } = useToast();
  const listingsRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [drafts, setDrafts] = useState<Listing[]>([]);
  const [reviews, setReviews] = useState<Awaited<ReturnType<typeof staysApi.hostReviews>>['data']>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [platformInstant, setPlatformInstant] = useState(true);

  const isAdmin = isDemoAdmin(user?.email);

  const reload = () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    Promise.all([
      staysApi.hostReservations(),
      staysApi.myListings(),
      staysApi.myDrafts(),
      staysApi.hostReviews().catch(() => ({ ok: true as const, data: [] })),
      staysApi.messageInbox().catch(() => ({ ok: true as const, data: [] })),
      staysApi.getPlatformSettings().catch(() => ({ ok: true as const, data: { instant_book_global: true } })),
    ])
      .then(([res, mine, dr, rev, inbox, platform]) => {
        setBookings(res.data);
        setListings(
          mine.data.filter((l) => l.listing_status !== 'draft' && l.listing_status !== 'deleted'),
        );
        setDrafts(dr.data);
        setReviews(rev.data);
        setUnreadMessages(inbox.data.length);
        setPlatformInstant(platform.data.instant_book_global);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
  }, [user]);

  const stats = useMemo(() => {
    const pending = bookings.filter((b) => isAwaitingApproval(b.status)).length;
    const today = todayIso();
    const checkInsToday = bookings.filter(
      (b) =>
        b.check_in === today &&
        [
          'confirmed',
          'paid',
          'in_stay',
          'checked_in',
          'waiting_for_payment',
          'pending',
          'pending_approval',
          'waiting_for_host_approval',
        ].includes(b.status),
    ).length;
    const monthDone = bookings.filter(
      (b) => isThisMonth(b.check_in) && ['paid', 'in_stay', 'completed'].includes(b.status),
    );
    const gross = monthDone.reduce((s, b) => s + Number(b.total_price || 0), 0);
    const net = Math.round(gross * (1 - HOST_FEE_RATE));
    return { pending, checkInsToday, unreadMessages, net, gross };
  }, [bookings, unreadMessages]);

  const recent = useMemo(
    () => [...bookings].sort((a, b) => b.check_in.localeCompare(a.check_in)).slice(0, 8),
    [bookings],
  );

  const firstListingId = listings[0]?.id;
  const statusDict = m.profile.status as Record<string, string>;

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">{m.nav.login}</Link>
      </div>
    );
  }

  return (
    <div className="container page zw-dash">
      <HostNav />

      <header className="zw-dash__hero">
        <p className="zw-dash__eyebrow">میزبانی</p>
        <h1>{m.hostDash.title}</h1>
        <p className="zw-dash__subtitle">{m.hostDash.subtitle}</p>
      </header>

      {loading && <LoadingSkeleton rows={4} />}
      {error && !loading && <ErrorState message={error} onRetry={reload} />}

      {!loading && !error && (
        <>
          <div className="zw-dash__cards">
            <Link to="/host/reservations" className="zw-dash__card zw-dash__card--accent">
              <span className="zw-dash__card-label">{m.hostDash.pendingRequests}</span>
              <strong>{stats.pending.toLocaleString('fa-IR')}</strong>
            </Link>
            <div className="zw-dash__card">
              <span className="zw-dash__card-label">{m.hostDash.checkInsToday}</span>
              <strong>{stats.checkInsToday.toLocaleString('fa-IR')}</strong>
            </div>
            <Link to="/messages" className="zw-dash__card">
              <span className="zw-dash__card-label">{m.hostDash.unreadMessages}</span>
              <strong>{stats.unreadMessages.toLocaleString('fa-IR')}</strong>
            </Link>
            <Link to="/host/earnings" className="zw-dash__card">
              <span className="zw-dash__card-label">{m.hostDash.monthNet}</span>
              <strong>{formatToman(stats.net)}</strong>
            </Link>
          </div>

          <div className="zw-dash__actions">
            {firstListingId ? (
              <Link to={`/host/listings/${firstListingId}/calendar`} className="zw-dash__action">
                {m.hostDash.actionCalendar}
              </Link>
            ) : (
              <button type="button" className="zw-dash__action" disabled>
                {m.hostDash.actionCalendar}
              </button>
            )}
            <button
              type="button"
              className="zw-dash__action"
              onClick={() => listingsRef.current?.scrollIntoView({ behavior: 'smooth' })}
            >
              {m.hostDash.actionListings}
            </button>
            <Link to="/messages" className="zw-dash__action">
              {m.hostDash.actionMessages}
            </Link>
            <Link to="/host/earnings" className="zw-dash__action">
              {m.hostDash.actionEarnings}
            </Link>
            <Link to="/host/reservations" className="zw-dash__action zw-dash__action--primary">
              {m.nav.reservations}
            </Link>
          </div>

          <HostAnalyticsPanel />

          <section className="zw-dash__section">
            <div className="zw-dash__section-head">
              <div>
                <h2>{m.hostDash.recentBookings}</h2>
                <p className="zw-dash__section-lead">آخرین درخواست‌ها و اقامت‌ها</p>
              </div>
              <Link to="/host/reservations" className="zw-dash__section-link">
                مشاهده همه
              </Link>
            </div>
            {recent.length === 0 ? (
              <EmptyState title={m.hostDash.noBookings} message={m.hostDash.noBookingsHint} />
            ) : (
              <ul className="zw-dash__bookings">
                {recent.map((b) => {
                  const tone = bookingStatusTone(b.status);
                  const photo = b.photos?.[0];
                  return (
                    <li key={b.id}>
                      <Link to={`/host/bookings/${b.id}`} className="zw-dash__booking-card">
                        <div className="zw-dash__booking-media" aria-hidden>
                          {photo ? (
                            <img src={photo} alt="" />
                          ) : (
                            <span className="zw-dash__guest-avatar">{guestInitial(b.guest_name)}</span>
                          )}
                        </div>
                        <div className="zw-dash__booking-body">
                          <div className="zw-dash__booking-top">
                            <strong>{b.listing_title}</strong>
                            <span className={`zw-status-chip zw-status-chip--${tone}`}>
                              {bookingStatusLabel(b.status, statusDict)}
                            </span>
                          </div>
                          <span className="muted">
                            {b.guest_name} · {formatJalaliRange(b.check_in, b.check_out)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div ref={listingsRef}>
            <ListingsSection
              listings={listings}
              drafts={drafts}
              reviews={reviews}
              platformInstant={platformInstant}
              isAdmin={isAdmin}
              onReload={reload}
              onPlatformToggle={() => {
                if (!isAdmin) return;
                staysApi
                  .updatePlatformSettings(!platformInstant)
                  .then((r) => {
                    setPlatformInstant(r.data.instant_book_global);
                    showToast(m.instantBook.title, 'success');
                  })
                  .catch((e) => showToast(e instanceof Error ? e.message : 'خطا', 'error'));
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
