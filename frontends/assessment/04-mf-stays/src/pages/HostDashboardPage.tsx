import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { staysApi, type Booking, type Listing } from '../api/client';
import { DashCollapsible } from '../components/DashCollapsible';
import { DetailModal } from '../components/detail/DetailModal';
import { HostAnalyticsPanel } from '../components/HostAnalyticsPanel';
import { ListingEditModal } from '../components/ListingEditModal';
import { ListingPhoto } from '../components/ListingPhoto';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/PageState';
import { SEARCH_BAR_MORPH_TRANSITION } from '../components/SearchBar';
import { useToast } from '../components/Toast';
import { IconEllipsis, IconTrash } from '../design-system/icons';
import { useAuth } from '../context/AuthContext';
import { usePersistedOpen } from '../hooks/usePersistedOpen';
import { useI18n } from '../i18n/LocaleContext';
import { bookingStatusLabel, bookingStatusTone } from '../utils/bookingStatusLabel';
import { formatJalaliRange } from '../utils/jalaali';

const LS_RECENT = 'zw-dash-collapse:recent-bookings';

const HOST_FEE_RATE = 0.12;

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

function ListingActionsMenu({
  listing,
  status,
  onEdit,
  onUnpublish,
  onRepublish,
  onDelete,
}: {
  listing: Listing;
  status: string;
  onEdit: () => void;
  onUnpublish: () => void;
  onRepublish: () => void;
  onDelete: () => void;
}) {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion ? { duration: 0 } : SEARCH_BAR_MORPH_TRANSITION;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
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

  return (
    <div className="zw-dash__listing-menu" ref={rootRef}>
      <button
        type="button"
        className="zw-dash__listing-menu-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={m.hostListings.moreActions}
        onClick={() => setOpen((v) => !v)}
      >
        <IconEllipsis size={18} />
      </button>
      <AnimatePresence>
        {open ? (
          <motion.ul
            key="menu"
            className="zw-dash__listing-menu-panel"
            role="menu"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={transition}
          >
            <li role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onEdit();
                }}
              >
                {m.hostListings.editListing}
              </button>
            </li>
            <li role="none">
              <Link role="menuitem" to={`/listing/${listing.id}`} onClick={() => setOpen(false)}>
                {m.hostDash.view}
              </Link>
            </li>
            <li role="none">
              <Link
                role="menuitem"
                to={`/host/listings/${listing.id}/calendar`}
                onClick={() => setOpen(false)}
              >
                {m.hostDash.calendar}
              </Link>
            </li>
            {status === 'published' && (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onUnpublish();
                  }}
                >
                  {m.hostListings.unpublish}
                </button>
              </li>
            )}
            {status === 'unpublished' && (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onRepublish();
                  }}
                >
                  {m.hostListings.republish}
                </button>
              </li>
            )}
            <li role="none">
              <button
                type="button"
                role="menuitem"
                className="is-danger"
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
              >
                <IconTrash size="sm" />
                {m.hostListings.delete}
              </button>
            </li>
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function DeleteListingModal({
  open,
  listingTitle,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  listingTitle?: string;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { m } = useI18n();
  return (
    <DetailModal
      open={open}
      title={m.hostListings.confirmDeleteTitle}
      onClose={busy ? () => undefined : onClose}
      className="zw-dash-delete-modal"
    >
      {listingTitle ? <p className="zw-dash-delete-modal__listing">{listingTitle}</p> : null}
      <p className="zw-dash-delete-modal__body">{m.hostListings.confirmDelete}</p>
      {error ? <p className="error">{error}</p> : null}
      <div className="zw-dash-delete-modal__actions">
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>
          {m.hostDash.cancel}
        </button>
        <button
          type="button"
          className="btn btn-primary zw-dash-delete-modal__confirm"
          disabled={busy}
          onClick={() => void onConfirm()}
        >
          {busy ? '…' : m.hostListings.confirmDeleteAction}
        </button>
      </div>
    </DetailModal>
  );
}

function ListingsSection({
  listings,
  drafts,
  reviews,
  platformInstant,
  isAdmin,
  onReload,
  onPlatformToggle,
  onListingUpdated,
  onDeleted,
}: {
  listings: Listing[];
  drafts: Listing[];
  reviews: Awaited<ReturnType<typeof staysApi.hostReviews>>['data'];
  platformInstant: boolean;
  isAdmin: boolean;
  onReload: () => void;
  onPlatformToggle: () => void;
  onListingUpdated: (listing: Listing) => void;
  onDeleted: (id: number) => void;
}) {
  const { m } = useI18n();
  const { showToast } = useToast();
  const [editing, setEditing] = useState<Listing | null>(null);
  const [replyId, setReplyId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Listing | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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

  async function deleteListing() {
    if (!pendingDelete) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await staysApi.deleteListing(pendingDelete.id);
      const removedId = pendingDelete.id;
      setPendingDelete(null);
      onDeleted(removedId);
      showToast(m.hostListings.deletedOk, 'success');
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : m.hostListings.actionFailed);
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <section id="listings-section" className="zw-dash__section">
      <div className="zw-dash__section-head">
        <div>
          <h2>{m.hostDash.listingsSection}</h2>
          <p className="zw-dash__section-lead">{m.hostListings.publicHint}</p>
        </div>
        <Link to="/host/become" className="btn btn-primary btn-sm">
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
            {drafts.map((l) => {
              const photo = l.photos?.[0];
              return (
                <li key={l.id} className="zw-dash__draft-item">
                  <Link
                    to={`/host/new-listing?step=offering&draftId=${l.id}`}
                    className="zw-dash__draft-card"
                  >
                    <span className="zw-dash__draft-card-media" aria-hidden>
                      {photo ? <ListingPhoto src={photo} alt="" /> : <span className="zw-dash__listing-ph" />}
                      <span className="zw-dash__draft-badge">پیش‌نویس</span>
                    </span>
                    <span className="zw-dash__draft-card-body">
                      <strong>{l.title || m.hostDash.untitledDraft}</strong>
                      <span className="muted">{l.city || m.hostListings.statusDraft}</span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    className="zw-dash__draft-delete"
                    aria-label={m.hostListings.delete}
                    onClick={() => {
                      setDeleteError(null);
                      setPendingDelete(l);
                    }}
                  >
                    <IconTrash size="sm" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {listings.length === 0 ? (
        <div className="zw-dash__empty-soft">
          <p className="muted">{m.hostDash.noListings}</p>
          <Link to="/host/become" className="btn btn-outline btn-sm">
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
                <div className="zw-dash__listing-media">
                  {photo ? <ListingPhoto src={photo} alt="" /> : <span className="zw-dash__listing-ph" />}
                  <ListingActionsMenu
                    listing={l}
                    status={status}
                    onEdit={() => setEditing(l)}
                    onUnpublish={() => void unpublishListing(l.id)}
                    onRepublish={() => void republishListing(l.id)}
                    onDelete={() => {
                      setDeleteError(null);
                      setPendingDelete(l);
                    }}
                  />
                </div>
                <div className="zw-dash__listing-body">
                  <strong className="zw-dash__listing-title">{l.title}</strong>
                  <p className="zw-dash__listing-meta muted">
                    {statusLabel} · {l.city} · {Number(l.price_per_night).toLocaleString('fa-IR')} تومان/شب
                  </p>
                  <div className="zw-dash__listing-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(l)}>
                      {m.hostDash.edit}
                    </button>
                    <Link to={`/listing/${l.id}`} className="btn btn-ghost btn-sm">
                      {m.hostDash.view}
                    </Link>
                    <Link to={`/host/listings/${l.id}/calendar`} className="btn btn-ghost btn-sm">
                      {m.hostDash.calendar}
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm zw-dash__listing-delete"
                      onClick={() => {
                        setDeleteError(null);
                        setPendingDelete(l);
                      }}
                    >
                      <IconTrash size="sm" />
                      {m.hostListings.delete}
                    </button>
                  </div>
                  <div className="zw-instant-book">
                    <span className="zw-instant-book__label muted">{m.instantBook.title}</span>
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
              </li>
            );
          })}
        </ul>
      )}

      <ListingEditModal
        open={editing != null}
        listing={editing}
        onClose={() => setEditing(null)}
        onSaved={(updated) => {
          onListingUpdated(updated);
          setEditing((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
        }}
      />

      <DeleteListingModal
        open={pendingDelete != null}
        listingTitle={pendingDelete?.title || m.hostDash.untitledDraft}
        busy={deleteBusy}
        error={deleteError}
        onClose={() => {
          if (deleteBusy) return;
          setPendingDelete(null);
          setDeleteError(null);
        }}
        onConfirm={() => void deleteListing()}
      />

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
  const { m, locale } = useI18n();
  const { pathname } = useLocation();
  const { showToast } = useToast();
  const listingsRef = useRef<HTMLDivElement>(null);
  const listingsFocused = pathname === '/host/listings' || pathname === '/host/listings/';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [drafts, setDrafts] = useState<Listing[]>([]);
  const [reviews, setReviews] = useState<Awaited<ReturnType<typeof staysApi.hostReviews>>['data']>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [platformInstant, setPlatformInstant] = useState(true);

  const isAdmin = Boolean(user?.is_admin);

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

  useEffect(() => {
    if (!listingsFocused || loading) return;
    const id = window.setTimeout(() => {
      listingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(id);
  }, [listingsFocused, loading]);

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
  const [recentOpen, toggleRecent] = usePersistedOpen(LS_RECENT, false);

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">{m.nav.login}</Link>
      </div>
    );
  }

  return (
    <div className="container page zw-dash">
      <header className="zw-dash__hero">
        <p className="zw-dash__eyebrow">میزبانی</p>
        <h1>{listingsFocused ? m.hostDash.listingsSection : locale === 'fa' ? 'امروز' : m.hostDash.title}</h1>
        <p className="zw-dash__subtitle">
          {listingsFocused
            ? m.hostListings.publicHint
            : m.hostDash.subtitle}
        </p>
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
            <Link to="/host/reservations" className="zw-dash__card">
              <span className="zw-dash__card-label">{m.hostDash.checkInsToday}</span>
              <strong>{stats.checkInsToday.toLocaleString('fa-IR')}</strong>
            </Link>
            <Link to="/host/messages" className="zw-dash__card">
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
              <Link to="/host/calendar" className="zw-dash__action">
                {m.hostDash.actionCalendar}
              </Link>
            ) : (
              <button type="button" className="zw-dash__action" disabled>
                {m.hostDash.actionCalendar}
              </button>
            )}
            <Link to="/host/listings" className="zw-dash__action">
              {m.hostDash.actionListings}
            </Link>
            <Link to="/host/reservations" className="zw-dash__action zw-dash__action--primary">
              {m.nav.reservations}
            </Link>
          </div>

          <HostAnalyticsPanel />

          <DashCollapsible
            id="zw-dash-recent"
            title={m.hostDash.recentBookings}
            lead="آخرین درخواست‌ها و اقامت‌ها"
            open={recentOpen}
            onToggle={toggleRecent}
            trailing={
              <Link to="/host/reservations" className="zw-dash__section-link">
                مشاهده همه
              </Link>
            }
          >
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
                            <ListingPhoto src={photo} alt="" />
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
          </DashCollapsible>

          <div ref={listingsRef}>
            <ListingsSection
              listings={listings}
              drafts={drafts}
              reviews={reviews}
              platformInstant={platformInstant}
              isAdmin={isAdmin}
              onReload={reload}
              onListingUpdated={(updated) => {
                setListings((prev) => prev.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)));
              }}
              onDeleted={(id) => {
                setListings((prev) => prev.filter((l) => l.id !== id));
                setDrafts((prev) => prev.filter((l) => l.id !== id));
              }}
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
