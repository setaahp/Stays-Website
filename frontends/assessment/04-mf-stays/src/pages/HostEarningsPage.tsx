import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type Booking } from '../api/client';
import { RequireHost } from '../components/RequireHost';
import { EmptyState, LoadingSkeleton } from '../components/PageState';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { HostNav } from '../components/HostNav';
import { bookingStatusLabel, bookingStatusTone } from '../utils/bookingStatusLabel';
import { formatJalaliShort } from '../utils/jalaali';

/** Demo platform fee taken from host gross. */
const HOST_FEE_RATE = 0.12;
/** Bookings that count toward earnings (guest has paid). */
const DONE_STATUSES = ['paid', 'in_stay', 'completed'];

function formatToman(n: number): string {
  return `${n.toLocaleString('fa-IR')} تومان`;
}

function monthKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(key: string, locale: string): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y!, m! - 1, 1);
  return d.toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-US', {
    month: 'short',
    year: 'numeric',
  });
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function EarningsInner() {
  const { user } = useAuth();
  const { m, locale } = useI18n();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const thisMonthKey = currentMonthKey();

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    staysApi
      .hostReservations()
      .then((r) => setBookings(r.data))
      .catch(() => setBookings([]))
      .finally(() => setLoading(false));
  }, [user]);

  const stats = useMemo(() => {
    const monthDone = bookings.filter(
      (b) => monthKey(b.check_in) === thisMonthKey && DONE_STATUSES.includes(b.status),
    );
    const gross = monthDone.reduce((s, b) => s + Number(b.total_price || 0), 0);
    const fees = Math.round(gross * HOST_FEE_RATE);
    return { gross, fees, net: gross - fees, count: monthDone.length };
  }, [bookings, thisMonthKey]);

  const chart = useMemo(() => {
    const now = new Date();
    const keys: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    const totals = keys.map((k) => {
      const rows = bookings.filter(
        (b) => monthKey(b.check_in) === k && DONE_STATUSES.includes(b.status),
      );
      return rows.reduce((s, b) => s + Number(b.total_price || 0), 0);
    });
    const max = Math.max(...totals, 1);
    return keys.map((k, i) => ({
      key: k,
      label: monthLabel(k, locale),
      gross: totals[i]!,
      pct: Math.max(Math.round((totals[i]! / max) * 100), totals[i]! > 0 ? 8 : 0),
      isCurrent: k === thisMonthKey,
    }));
  }, [bookings, locale, thisMonthKey]);

  const tableRows = useMemo(
    () =>
      bookings
        .filter((b) => DONE_STATUSES.includes(b.status))
        .sort((a, b) => b.check_in.localeCompare(a.check_in)),
    [bookings],
  );

  const hasData = stats.count > 0 || tableRows.length > 0;

  return (
    <div className="container page zw-earnings-page">
      <HostNav />

      <header className="zw-earnings-page__hero">
        <p className="zw-earnings-page__eyebrow">{m.earnings.eyebrow}</p>
        <h1>{m.earnings.title}</h1>
        <p className="zw-earnings-page__subtitle">{m.earnings.subtitle}</p>
        <p className="zw-earnings-page__fee-note">{m.earnings.feeNote}</p>
      </header>

      {loading && <LoadingSkeleton rows={5} />}

      {!loading && !hasData && (
        <EmptyState title={m.earnings.empty} message={m.earnings.emptyHint} />
      )}

      {!loading && hasData && (
        <>
          <section className="zw-earnings-page__spotlight" aria-label={m.earnings.net}>
            <div className="zw-earnings-page__spotlight-copy">
              <span className="zw-earnings-page__spotlight-label">{m.earnings.net}</span>
              <strong className="zw-earnings-page__spotlight-value">{formatToman(stats.net)}</strong>
              <p className="zw-earnings-page__spotlight-hint">{m.earnings.netHint}</p>
            </div>
            <div className="zw-earnings-page__spotlight-meta">
              <div>
                <span>{m.earnings.thisMonthGross}</span>
                <strong>{formatToman(stats.gross)}</strong>
              </div>
              <div>
                <span>{m.earnings.fee12}</span>
                <strong>{formatToman(stats.fees)}</strong>
              </div>
            </div>
          </section>

          <section className="zw-earnings-page__stats" aria-label={m.earnings.thisMonthGross}>
            <article className="zw-earnings-page__stat">
              <span className="zw-earnings-page__stat-label">{m.earnings.thisMonthGross}</span>
              <strong>{formatToman(stats.gross)}</strong>
            </article>
            <article className="zw-earnings-page__stat">
              <span className="zw-earnings-page__stat-label">{m.earnings.bookingCount}</span>
              <strong>{stats.count.toLocaleString('fa-IR')}</strong>
            </article>
            <article className="zw-earnings-page__stat">
              <span className="zw-earnings-page__stat-label">{m.earnings.fee12}</span>
              <strong>{formatToman(stats.fees)}</strong>
            </article>
            <article className="zw-earnings-page__stat zw-earnings-page__stat--net">
              <span className="zw-earnings-page__stat-label">{m.earnings.net}</span>
              <strong>{formatToman(stats.net)}</strong>
            </article>
          </section>

          <section className="zw-earnings-page__panel">
            <div className="zw-earnings-page__panel-head">
              <div>
                <h2>{m.earnings.chartTitle}</h2>
                <p className="muted">{m.earnings.chartHint}</p>
              </div>
            </div>
            <div className="zw-earnings-chart__bars" role="img" aria-label={m.earnings.chartTitle}>
              {chart.map((bar) => (
                <div
                  key={bar.key}
                  className={`zw-earnings-chart__col${bar.isCurrent ? ' is-current' : ''}`}
                >
                  <div className="zw-earnings-chart__track">
                    <div
                      className="zw-earnings-chart__fill"
                      style={{ height: `${bar.pct}%` }}
                      title={formatToman(bar.gross)}
                    />
                  </div>
                  <span className="zw-earnings-chart__label">{bar.label}</span>
                  <span className="zw-earnings-chart__value">
                    {bar.gross > 0 ? bar.gross.toLocaleString('fa-IR') : '—'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="zw-earnings-page__panel">
            <div className="zw-earnings-page__panel-head">
              <div>
                <h2>{m.earnings.tableTitle}</h2>
                <p className="muted">{m.earnings.tableHint}</p>
              </div>
              <span className="zw-earnings-page__count">
                {tableRows.length.toLocaleString('fa-IR')} {m.earnings.bookingCount}
              </span>
            </div>
            <div className="zw-earnings-table-wrap">
              <table className="zw-earnings-table">
                <thead>
                  <tr>
                    <th>{m.earnings.colGuest}</th>
                    <th>{m.earnings.colListing}</th>
                    <th>{m.earnings.colCheckIn}</th>
                    <th>{m.earnings.colCheckOut}</th>
                    <th>{m.earnings.colTotal}</th>
                    <th>{m.earnings.colFee}</th>
                    <th>{m.earnings.colNet}</th>
                    <th>{m.earnings.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((b) => {
                    const total = Number(b.total_price || 0);
                    const fee = Math.round(total * HOST_FEE_RATE);
                    const net = total - fee;
                    const tone = bookingStatusTone(b.status);
                    return (
                      <tr key={b.id}>
                        <td>
                          <span className="zw-earnings-table__guest">{b.guest_name || '—'}</span>
                        </td>
                        <td>
                          <Link to={`/host/bookings/${b.id}`} className="zw-earnings-table__listing">
                            {b.listing_title}
                          </Link>
                        </td>
                        <td>{formatJalaliShort(b.check_in)}</td>
                        <td>{formatJalaliShort(b.check_out)}</td>
                        <td>{formatToman(total)}</td>
                        <td className="zw-earnings-table__fee">{formatToman(fee)}</td>
                        <td className="zw-earnings-table__net">{formatToman(net)}</td>
                        <td>
                          <span className={`zw-status-chip zw-status-chip--${tone}`}>
                            {bookingStatusLabel(b.status, m.profile.status)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <div className="zw-earnings-page__footer">
        <Link to="/host/listings" className="btn btn-outline">
          {m.hostDash.backDashboard}
        </Link>
      </div>
    </div>
  );
}

export function HostEarningsPage() {
  return (
    <RequireHost>
      <EarningsInner />
    </RequireHost>
  );
}
