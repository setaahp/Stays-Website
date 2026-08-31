import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type Booking, type Listing } from '../api/client';
import { loadLocalDraft } from '../becomeHost/draftStorage';
import { BECOME_HOST_ENTRY } from '../components/becomeHost';
import { ErrorState, LoadingSkeleton } from '../components/PageState';
import { ListingPhoto } from '../components/ListingPhoto';
import { useAuth } from '../context/AuthContext';
import { IconBook, IconCalendarDays, IconLuggage } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { bookingStatusLabel, bookingStatusTone, isPendingHostDecision } from '../utils/bookingStatusLabel';
import { todayLocalIso } from '../utils/dates';
import { formatJalaliRange, formatJalaliShort } from '../utils/jalaali';
import './host-today.css';

type Tab = 'today' | 'upcoming';

const ACTIVE_STAY = new Set([
  'confirmed',
  'paid',
  'in_stay',
  'checked_in',
  'reserved',
  'waiting_for_payment',
]);

function isActiveStay(status: string) {
  return ACTIVE_STAY.has(status) || status.includes('confirm') || status.includes('paid');
}

async function resolveCompleteListingHref(userId: number): Promise<string> {
  try {
    const drafts = await staysApi.myDrafts();
    const first = drafts.data?.[0];
    if (first?.id) {
      return `/host/new-listing?step=offering&draftId=${first.id}`;
    }
  } catch {
    /* fall through */
  }
  for (const kind of ['home', 'experience', 'service'] as const) {
    const local = loadLocalDraft(userId, kind);
    if (!local) continue;
    if (local.listingId) {
      return `/host/new-listing?step=offering&draftId=${local.listingId}`;
    }
    if (kind === 'home') return BECOME_HOST_ENTRY;
    if (kind === 'experience') return '/host/become/experience';
    return '/host/become/service';
  }
  return '/host/listings';
}

/**
 * Host "Today" hub — Today / Upcoming tabs with real host reservation data.
 */
export function HostTodayPage() {
  const { user } = useAuth();
  const { m, locale } = useI18n();
  const t = (fa: string, en: string) => (locale === 'fa' ? fa : en);

  const [tab, setTab] = useState<Tab>('today');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [completeHref, setCompleteHref] = useState('/host/listings');

  const today = todayLocalIso();

  const reload = () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    Promise.all([
      staysApi.hostReservations(),
      staysApi.myListings(),
      resolveCompleteListingHref(user.id),
    ])
      .then(([res, mine, href]) => {
        setBookings(res.data || []);
        setListings(
          (mine.data || []).filter(
            (l) => l.listing_status !== 'draft' && l.listing_status !== 'deleted',
          ),
        );
        setCompleteHref(href);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
  }, [user?.id]);

  const todayBuckets = useMemo(() => {
    const arriving: Booking[] = [];
    const departing: Booking[] = [];
    const staying: Booking[] = [];
    const pending: Booking[] = [];

    for (const b of bookings) {
      if (isPendingHostDecision(b.status)) {
        pending.push(b);
        continue;
      }
      if (!isActiveStay(b.status) && !['checked_out', 'completed'].includes(b.status)) continue;
      if (b.check_in === today) arriving.push(b);
      else if (b.check_out === today) departing.push(b);
      else if (b.check_in < today && b.check_out > today) staying.push(b);
    }
    return { arriving, departing, staying, pending };
  }, [bookings, today]);

  const upcoming = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            b.check_in > today &&
            (isActiveStay(b.status) || isPendingHostDecision(b.status)),
        )
        .sort((a, b) => a.check_in.localeCompare(b.check_in)),
    [bookings, today],
  );

  const hasPublished = listings.length > 0;
  const todayEmpty =
    !hasPublished ||
    (todayBuckets.arriving.length === 0 &&
      todayBuckets.departing.length === 0 &&
      todayBuckets.staying.length === 0 &&
      todayBuckets.pending.length === 0);
  const upcomingEmpty = !hasPublished || upcoming.length === 0;

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">{m.nav.login}</Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container page htoday">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container page htoday">
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }

  const statusDict = m.profile.status as Record<string, string>;

  return (
    <div className="container page htoday" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      <div className="htoday__tabs" role="tablist" aria-label={t('بازه زمانی', 'Time range')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'today'}
          className={`htoday__tab${tab === 'today' ? ' is-active' : ''}`}
          onClick={() => setTab('today')}
        >
          {t('امروز', 'Today')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'upcoming'}
          className={`htoday__tab${tab === 'upcoming' ? ' is-active' : ''}`}
          onClick={() => setTab('upcoming')}
        >
          {t('پیش رو', 'Upcoming')}
        </button>
      </div>

      {tab === 'today' ? (
        todayEmpty ? (
          <EmptyReservations
            title={t('شما هیچ رزروی ندارید', "You don't have any reservations")}
            sub={
              hasPublished
                ? t(
                    'وقتی مهمان رزرو کند، ورود و خروج‌های امروز اینجا دیده می‌شود.',
                    "When guests book, today's arrivals and departures will show up here.",
                  )
                : t(
                    'برای دریافت رزرو، باید آگهی خود را کامل و منتشر کنید',
                    "To get booked, you'll need to complete and publish your listing",
                  )
            }
            ctaLabel={t('تکمیل آگهی شما', 'Complete your listing')}
            ctaTo={completeHref}
          />
        ) : (
          <div className="htoday__sections">
            {todayBuckets.pending.length > 0 && (
              <Section title={t('درخواست‌های در انتظار', 'Pending requests')}>
                {todayBuckets.pending.map((b) => (
                  <ReservationCard key={b.id} booking={b} statusDict={statusDict} kind="pending" />
                ))}
              </Section>
            )}
            {todayBuckets.arriving.length > 0 && (
              <Section title={t('ورود امروز', "Today's arrivals")}>
                {todayBuckets.arriving.map((b) => (
                  <ReservationCard key={b.id} booking={b} statusDict={statusDict} kind="arrive" />
                ))}
              </Section>
            )}
            {todayBuckets.departing.length > 0 && (
              <Section title={t('خروج امروز', "Today's departures")}>
                {todayBuckets.departing.map((b) => (
                  <ReservationCard key={b.id} booking={b} statusDict={statusDict} kind="depart" />
                ))}
              </Section>
            )}
            {todayBuckets.staying.length > 0 && (
              <Section title={t('اقامت در جریان', 'Currently staying')}>
                {todayBuckets.staying.map((b) => (
                  <ReservationCard key={b.id} booking={b} statusDict={statusDict} kind="stay" />
                ))}
              </Section>
            )}
          </div>
        )
      ) : upcomingEmpty ? (
        <EmptyReservations
          title={t('رزرو پیش‌رویی ندارید', 'No upcoming reservations')}
          sub={
            hasPublished
              ? t(
                  'رزروهای آینده‌ات اینجا نمایش داده می‌شوند.',
                  'Future reservations will appear here.',
                )
              : t(
                  'برای دریافت رزرو، باید آگهی خود را کامل و منتشر کنید',
                  "To get booked, you'll need to complete and publish your listing",
                )
          }
          ctaLabel={t('تکمیل آگهی شما', 'Complete your listing')}
          ctaTo={completeHref}
        />
      ) : (
        <div className="htoday__sections">
          <Section title={t('رزروهای پیش رو', 'Upcoming reservations')}>
            {upcoming.map((b) => (
              <ReservationCard key={b.id} booking={b} statusDict={statusDict} kind="upcoming" />
            ))}
          </Section>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="htoday__section">
      <h2 className="htoday__section-title">{title}</h2>
      <ul className="htoday__list">{children}</ul>
    </section>
  );
}

function EmptyReservations({
  title,
  sub,
  ctaLabel,
  ctaTo,
}: {
  title: string;
  sub: string;
  ctaLabel: string;
  ctaTo: string;
}) {
  return (
    <div className="htoday__empty">
      <div className="htoday__empty-art" aria-hidden>
        <IconBook size={48} />
      </div>
      <h1 className="htoday__empty-title">{title}</h1>
      <p className="htoday__empty-sub muted">{sub}</p>
      <Link to={ctaTo} className="btn btn-primary htoday__empty-cta">
        {ctaLabel}
      </Link>
    </div>
  );
}

function ReservationCard({
  booking,
  statusDict,
  kind,
}: {
  booking: Booking;
  statusDict: Record<string, string>;
  kind: 'arrive' | 'depart' | 'stay' | 'pending' | 'upcoming';
}) {
  const { m, locale } = useI18n();
  const photo = booking.photos?.[0];
  const tone = bookingStatusTone(booking.status);
  const kindLabel =
    kind === 'arrive'
      ? locale === 'fa'
        ? 'ورود'
        : 'Arriving'
      : kind === 'depart'
        ? locale === 'fa'
          ? 'خروج'
          : 'Departing'
        : kind === 'stay'
          ? locale === 'fa'
            ? 'در اقامتگاه'
            : 'Staying'
          : kind === 'pending'
            ? locale === 'fa'
              ? 'در انتظار'
              : 'Pending'
            : locale === 'fa'
              ? 'پیش رو'
              : 'Upcoming';

  return (
    <li>
      <Link to={`/host/bookings/${booking.id}`} className="htoday__card">
        <div className="htoday__card-media" aria-hidden>
          {photo ? (
            <ListingPhoto src={photo} alt="" />
          ) : (
            <span className="htoday__card-ph">
              {kind === 'depart' ? <IconLuggage size={22} /> : <IconCalendarDays size={22} />}
            </span>
          )}
        </div>
        <div className="htoday__card-body">
          <div className="htoday__card-top">
            <strong>{booking.listing_title || `#${booking.listing_id}`}</strong>
            <span className={`zw-status-chip zw-status-chip--${tone}`}>
              {bookingStatusLabel(booking.status, statusDict)}
            </span>
          </div>
          <p className="htoday__card-meta muted">
            <span className="htoday__kind">{kindLabel}</span>
            {' · '}
            {booking.guest_name || m.messages.guestFallback || 'مهمان'}
            {' · '}
            {kind === 'upcoming' || kind === 'stay'
              ? formatJalaliRange(booking.check_in, booking.check_out)
              : kind === 'arrive'
                ? formatJalaliShort(booking.check_in)
                : formatJalaliShort(booking.check_out)}
          </p>
        </div>
      </Link>
    </li>
  );
}
