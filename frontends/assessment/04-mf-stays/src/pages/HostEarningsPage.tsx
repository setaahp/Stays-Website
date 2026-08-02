import { useCallback, useEffect, useMemo, useState } from 'react';
import { staysApi, type HostPayout } from '../api/client';
import { RequireHost } from '../components/RequireHost';
import { EmptyState, LoadingSkeleton } from '../components/PageState';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { HostNav } from '../components/HostNav';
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
  if (s === 'pending' || s === 'scheduled') return 'pending';
  if (s === 'failed' || s === 'canceled' || s === 'cancelled') return 'bad';
  return 'neutral';
}

function payoutStatusLabel(status: string, m: ReturnType<typeof useI18n>['m']): string {
  const s = status.toLowerCase();
  if (s === 'paid' || s === 'succeeded') return m.earnings.statusPaid;
  if (s === 'pending') return m.earnings.statusPending;
  if (s === 'scheduled') return m.earnings.statusScheduled;
  if (s === 'failed') return m.earnings.statusFailed;
  return status;
}

function EarningsInner() {
  const { user } = useAuth();
  const { m, locale } = useI18n();
  const [payouts, setPayouts] = useState<HostPayout[]>([]);
  const [summary, setSummary] = useState({
    this_month_net: 0,
    this_month_count: 0,
    paid_total: 0,
    pending_total: 0,
    payout_count: 0,
  });
  const [chartRaw, setChartRaw] = useState<Array<{ month: string; amount: number }>>([]);
  const [stripeStatus, setStripeStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboarding, setOnboarding] = useState(false);
  const [onboardError, setOnboardError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!user) return;
    setLoading(true);
    staysApi
      .hostPayouts()
      .then((r) => {
        setPayouts(r.data.payouts);
        setSummary(r.data.summary);
        setChartRaw(r.data.chart);
        setStripeStatus(r.data.stripe?.onboarding_status ?? null);
      })
      .catch(() => {
        setPayouts([]);
        setSummary({
          this_month_net: 0,
          this_month_count: 0,
          paid_total: 0,
          pending_total: 0,
          payout_count: 0,
        });
        setChartRaw([]);
        setStripeStatus(null);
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

  const hasData = summary.payout_count > 0 || payouts.length > 0;
  const stripeActive = (stripeStatus || '').toLowerCase() === 'active';
  const stripePending = Boolean(stripeStatus) && !stripeActive;

  const startOnboard = async () => {
    setOnboardError(null);
    setOnboarding(true);
    try {
      const res = await staysApi.hostStripeOnboard();
      const url = res.data.url;
      if (!url) throw new Error(m.earnings.connectError);
      window.location.assign(url);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : m.earnings.connectError;
      setOnboardError(msg || m.earnings.connectError);
      setOnboarding(false);
    }
  };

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

      {!loading && !stripeActive && (
        <section className="zw-earnings-page__connect" aria-label={m.earnings.connectTitle}>
          <div className="zw-earnings-page__connect-copy">
            <h2>{m.earnings.connectTitle}</h2>
            <p>{stripePending ? m.earnings.connectPending : m.earnings.connectBody}</p>
            {onboardError && <p className="error">{onboardError}</p>}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={onboarding}
            onClick={() => void startOnboard()}
          >
            {onboarding
              ? m.earnings.connectLoading
              : stripePending
                ? m.earnings.connectContinue
                : m.earnings.connectCta}
          </button>
        </section>
      )}

      {!loading && stripeActive && (
        <p className="zw-earnings-page__connect-ok muted">{m.earnings.connectActive}</p>
      )}

      {!loading && !hasData && (
        <EmptyState title={m.earnings.empty} message={m.earnings.emptyHint} />
      )}

      {!loading && hasData && (
        <>
          <section className="zw-earnings-page__spotlight" aria-label={m.earnings.net}>
            <div className="zw-earnings-page__spotlight-copy">
              <span className="zw-earnings-page__spotlight-label">{m.earnings.net}</span>
              <strong className="zw-earnings-page__spotlight-value">
                {formatToman(summary.this_month_net)}
              </strong>
              <p className="zw-earnings-page__spotlight-hint">{m.earnings.netHint}</p>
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
              <span className="zw-earnings-page__stat-label">{m.earnings.payoutCount}</span>
              <strong>{summary.this_month_count.toLocaleString('fa-IR')}</strong>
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
                    <th>{m.earnings.colTransfer}</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.map((p) => (
                    <tr key={p.id}>
                      <td>{formatToman(p.amount)}</td>
                      <td>
                        <span className={`zw-earnings-status zw-earnings-status--${payoutStatusTone(p.status)}`}>
                          {payoutStatusLabel(p.status, m)}
                        </span>
                      </td>
                      <td>{p.scheduled_for ? formatJalaliShort(p.scheduled_for) : '—'}</td>
                      <td>{p.paid_at ? formatJalaliShort(p.paid_at) : '—'}</td>
                      <td className="zw-earnings-table__mono" title={p.stripe_transfer_id ?? undefined}>
                        {p.stripe_transfer_id
                          ? `${p.stripe_transfer_id.slice(0, 18)}${p.stripe_transfer_id.length > 18 ? '…' : ''}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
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
