import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type HostPayout, type HostPayoutProfile } from '../api/client';
import { RequireHost } from '../components/RequireHost';
import { EmptyState, LoadingSkeleton } from '../components/PageState';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { maskIranSheba } from '../lib/iranSheba';
import { formatJalaliShort } from '../utils/jalaali';

function formatToman(n: number): string {
  return `${n.toLocaleString('fa-IR')} تومان`;
}

function monthLabel(key: string, locale: string): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y!, m! - 1, 1);
  return d.toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-US', {
    month: 'short',
    year: 'numeric',
  });
}

function payoutStatusTone(status: string): string {
  const s = status.toLowerCase();
  if (s === 'paid' || s === 'succeeded') return 'ok';
  if (s === 'pending' || s === 'scheduled' || s === 'processing') return 'pending';
  if (s === 'failed' || s === 'canceled' || s === 'cancelled' || s === 'rejected') return 'bad';
  return 'neutral';
}

function payoutStatusLabel(status: string, m: ReturnType<typeof useI18n>['m']): string {
  const s = status.toLowerCase();
  if (s === 'paid' || s === 'succeeded') return m.earnings.statusPaid;
  if (s === 'pending') return m.earnings.statusPending;
  if (s === 'scheduled') return m.earnings.statusScheduled;
  if (s === 'processing') return m.earnings.statusProcessing;
  if (s === 'failed' || s === 'rejected') return m.earnings.statusFailed;
  return status;
}

function shabaStatusLabel(
  status: HostPayoutProfile['shaba_verification_status'],
  m: ReturnType<typeof useI18n>['m'],
): string {
  switch (status) {
    case 'verified':
      return m.settings.shabaStatusVerified;
    case 'pending':
      return m.settings.shabaStatusPending;
    case 'rejected':
      return m.settings.shabaStatusRejected;
    default:
      return m.settings.shabaStatusNotSubmitted;
  }
}

function EarningsInner() {
  const { user } = useAuth();
  const { m, locale } = useI18n();
  const [payouts, setPayouts] = useState<HostPayout[]>([]);
  const [profile, setProfile] = useState<HostPayoutProfile | null>(null);
  const [summary, setSummary] = useState({
    this_month_net: 0,
    this_month_count: 0,
    paid_total: 0,
    pending_total: 0,
    unsettled_total: 0,
    payout_count: 0,
  });
  const [chartRaw, setChartRaw] = useState<Array<{ month: string; amount: number }>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!user) return;
    setLoading(true);
    staysApi
      .hostPayouts()
      .then((r) => {
        setPayouts(r.data.payouts);
        setProfile(r.data.payout_profile);
        setSummary(r.data.summary);
        setChartRaw(r.data.chart);
      })
      .catch(() => {
        setPayouts([]);
        setProfile(null);
        setSummary({
          this_month_net: 0,
          this_month_count: 0,
          paid_total: 0,
          pending_total: 0,
          unsettled_total: 0,
          payout_count: 0,
        });
        setChartRaw([]);
      })
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const chart = useMemo(() => {
    const max = Math.max(...chartRaw.map((c) => c.amount), 1);
    const thisMonthKey = chartRaw.length ? chartRaw[chartRaw.length - 1]!.month : '';
    return chartRaw.map((bar) => ({
      key: bar.month,
      label: monthLabel(bar.month, locale),
      amount: bar.amount,
      pct: Math.max(Math.round((bar.amount / max) * 100), bar.amount > 0 ? 8 : 0),
      isCurrent: bar.month === thisMonthKey,
    }));
  }, [chartRaw, locale]);

  const maskedSheba = maskIranSheba(profile?.shaba_number);
  const hasLedger = summary.payout_count > 0 || payouts.length > 0;
  const hasUnsettled = summary.unsettled_total > 0;

  return (
    <div className="container page zw-earnings-page">
      <header className="zw-earnings-page__hero">
        <p className="zw-earnings-page__eyebrow">{m.earnings.eyebrow}</p>
        <h1>{m.earnings.title}</h1>
        <p className="zw-earnings-page__subtitle">{m.earnings.subtitle}</p>
        <p className="zw-earnings-page__fee-note">{m.earnings.feeNote}</p>
      </header>

      {loading && <LoadingSkeleton rows={5} />}

      {!loading && profile ? (
        <section className="zw-earnings-page__payout-profile" aria-label={m.earnings.payoutProfileTitle}>
          <div className="zw-earnings-page__payout-profile-head">
            <h2>{m.earnings.payoutProfileTitle}</h2>
            <Link to="/account-settings/payments" className="btn btn-outline btn-sm">
              {m.earnings.editPayoutProfile}
            </Link>
          </div>
          <dl className="zw-earnings-page__payout-dl">
            <div>
              <dt>{m.earnings.colSheba}</dt>
              <dd dir="ltr">{maskedSheba ?? m.settings.notProvided}</dd>
            </div>
            <div>
              <dt>{m.settings.shabaOwnerName}</dt>
              <dd>{profile.shaba_owner_name?.trim() || m.settings.notProvided}</dd>
            </div>
            <div>
              <dt>{m.earnings.colShabaStatus}</dt>
              <dd>{shabaStatusLabel(profile.shaba_verification_status, m)}</dd>
            </div>
            <div>
              <dt>{m.earnings.settlementMode}</dt>
              <dd>{m.earnings.settlementManualWeekly}</dd>
            </div>
          </dl>
          <p className="muted zw-earnings-page__settlement-note">{m.earnings.settlementNote}</p>
        </section>
      ) : null}

      {!loading && !hasLedger && !hasUnsettled ? (
        <EmptyState title={m.earnings.empty} message={m.earnings.emptyHint} />
      ) : null}

      {!loading && (hasLedger || hasUnsettled) && (
        <>
          <section className="zw-earnings-page__spotlight" aria-label={m.earnings.net}>
            <div className="zw-earnings-page__spotlight-copy">
              <span className="zw-earnings-page__spotlight-label">{m.earnings.unsettledTotal}</span>
              <strong className="zw-earnings-page__spotlight-value">
                {formatToman(summary.unsettled_total)}
              </strong>
              <p className="zw-earnings-page__spotlight-hint">{m.earnings.unsettledHint}</p>
            </div>
            <div className="zw-earnings-page__spotlight-meta">
              <div>
                <span>{m.earnings.paidTotal}</span>
                <strong>{formatToman(summary.paid_total)}</strong>
              </div>
              <div>
                <span>{m.earnings.pendingTotal}</span>
                <strong>{formatToman(summary.pending_total)}</strong>
              </div>
            </div>
          </section>

          <section className="zw-earnings-page__stats" aria-label={m.earnings.net}>
            <article className="zw-earnings-page__stat">
              <span className="zw-earnings-page__stat-label">{m.earnings.net}</span>
              <strong>{formatToman(summary.this_month_net)}</strong>
            </article>
            <article className="zw-earnings-page__stat">
              <span className="zw-earnings-page__stat-label">{m.earnings.unsettledTotal}</span>
              <strong>{formatToman(summary.unsettled_total)}</strong>
            </article>
            <article className="zw-earnings-page__stat">
              <span className="zw-earnings-page__stat-label">{m.earnings.paidTotal}</span>
              <strong>{formatToman(summary.paid_total)}</strong>
            </article>
            <article className="zw-earnings-page__stat zw-earnings-page__stat--net">
              <span className="zw-earnings-page__stat-label">{m.earnings.pendingTotal}</span>
              <strong>{formatToman(summary.pending_total)}</strong>
            </article>
          </section>

          {hasLedger ? (
            <>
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
                          title={formatToman(bar.amount)}
                        />
                      </div>
                      <span className="zw-earnings-chart__label">{bar.label}</span>
                      <span className="zw-earnings-chart__value">
                        {bar.amount > 0 ? bar.amount.toLocaleString('fa-IR') : '—'}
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
                </div>
                <div className="zw-earnings-table-wrap">
                  <table className="zw-earnings-table">
                    <thead>
                      <tr>
                        <th>{m.earnings.colAmount}</th>
                        <th>{m.earnings.colStatus}</th>
                        <th>{m.earnings.colScheduled}</th>
                        <th>{m.earnings.colPaidAt}</th>
                        <th>{m.earnings.colTracking}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payouts.map((p) => (
                        <tr key={p.id}>
                          <td>{formatToman(p.amount)}</td>
                          <td>
                            <span
                              className={`zw-earnings-status zw-earnings-status--${payoutStatusTone(p.status)}`}
                            >
                              {payoutStatusLabel(p.status, m)}
                            </span>
                          </td>
                          <td>{p.scheduled_for ? formatJalaliShort(p.scheduled_for) : '—'}</td>
                          <td>{p.paid_at ? formatJalaliShort(p.paid_at) : '—'}</td>
                          <td className="zw-earnings-table__mono" dir="ltr">
                            {p.bank_tracking_code || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : null}
        </>
      )}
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
