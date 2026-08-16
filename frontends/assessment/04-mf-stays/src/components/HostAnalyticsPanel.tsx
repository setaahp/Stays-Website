import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type HostAnalytics, type AnalyticsPeriod } from '../api/client';
import { DashCollapsible } from './DashCollapsible';
import { usePersistedOpen } from '../hooks/usePersistedOpen';
import { useI18n } from '../i18n/LocaleContext';
import { formatJalaliShort } from '../utils/jalaali';

type SortKey = 'title' | 'views' | 'bookings' | 'revenue' | 'rating';

const LS_PERF = 'zw-dash-collapse:performance';
const LS_FUNNEL = 'zw-dash-collapse:funnel';
const LS_LISTINGS = 'zw-dash-collapse:listings-table';

function formatMoney(n: number, locale: string): string {
  return `${n.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} ${locale === 'fa' ? 'تومان' : 'IRR'}`;
}

function pct(n: number, locale: string): string {
  return `${n.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}%`;
}

/** Guard invalid funnel drop-off display (e.g. <-100% when downstream > baseline). */
function safeDropoff(n: number | null | undefined): number | null {
  if (n == null || Number.isNaN(n)) return null;
  return Math.max(-100, Math.min(100, n));
}

function EarningsChart({
  series,
  locale,
}: {
  series: HostAnalytics['earnings_series'];
  locale: string;
}) {
  const max = Math.max(...series.map((s) => s.gross), 1);
  const w = 560;
  const h = 180;
  const pad = 28;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  if (series.length === 0) {
    return <p className="muted zw-analytics__empty-chart">—</p>;
  }
  const points = series.map((s, i) => {
    const x = pad + (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
    const y = pad + innerH - (s.gross / max) * innerH;
    return { x, y, ...s };
  });
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const area =
    `${line} L${points[points.length - 1]!.x},${pad + innerH} L${points[0]!.x},${pad + innerH} Z`;

  return (
    <svg className="zw-analytics__line" viewBox={`0 0 ${w} ${h}`} role="img">
      <path d={area} className="zw-analytics__line-area" />
      <path d={line} className="zw-analytics__line-path" fill="none" />
      {points.map((p) => (
        <circle key={p.date} cx={p.x} cy={p.y} r={3.5} className="zw-analytics__line-dot">
          <title>{`${p.label}: ${formatMoney(p.gross, locale)}`}</title>
        </circle>
      ))}
    </svg>
  );
}

function SourcesPie({
  sources,
  labels,
}: {
  sources: HostAnalytics['booking_sources'];
  labels: Record<string, string>;
}) {
  const total = sources.reduce((s, r) => s + r.count, 0) || 1;
  const colors = ['#0f766e', '#c4a574', '#5b7c99'];
  let angle = -Math.PI / 2;
  const cx = 90;
  const cy = 90;
  const r = 70;
  const slices = sources.map((row, i) => {
    const frac = row.count / total;
    const start = angle;
    const sweep = frac * Math.PI * 2;
    angle += sweep;
    const x1 = cx + r * Math.cos(start);
    const y1 = cy + r * Math.sin(start);
    const x2 = cx + r * Math.cos(start + sweep);
    const y2 = cy + r * Math.sin(start + sweep);
    const large = sweep > Math.PI ? 1 : 0;
    const d =
      row.count === 0
        ? ''
        : frac >= 0.999
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
    return { ...row, d, color: colors[i % colors.length]!, label: labels[row.source] || row.source };
  });

  return (
    <div className="zw-analytics__pie-wrap">
      <svg viewBox="0 0 180 180" className="zw-analytics__pie" role="img">
        {total === 0 || sources.every((s) => s.count === 0) ? (
          <circle cx={cx} cy={cy} r={r} className="zw-analytics__pie-empty" />
        ) : (
          slices.map((s) => (s.d ? <path key={s.source} d={s.d} fill={s.color} /> : null))
        )}
      </svg>
      <ul className="zw-analytics__pie-legend">
        {slices.map((s) => (
          <li key={s.source}>
            <span style={{ background: s.color }} />
            {s.label}
            <strong>{s.count}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FunnelChart({
  funnel,
  labels,
  locale,
}: {
  funnel: HostAnalytics['funnel'];
  labels: { views: string; wishlist: string; requests: string; confirmed: string; dropoff: string };
  locale: string;
}) {
  const steps = [
    { key: 'views', value: funnel.views, label: labels.views },
    { key: 'wishlist', value: funnel.wishlist_adds, label: labels.wishlist },
    { key: 'requests', value: funnel.booking_requests, label: labels.requests },
    { key: 'confirmed', value: funnel.confirmed, label: labels.confirmed },
  ];
  const dropoffs = [
    safeDropoff(funnel.dropoff.views_to_wishlist),
    safeDropoff(funnel.dropoff.wishlist_to_request),
    safeDropoff(funnel.dropoff.request_to_confirmed),
  ];
  const loc = locale === 'fa' ? 'fa-IR' : 'en-US';

  return (
    <div className="zw-analytics__funnel">
      {steps.map((step, i) => (
        <div key={step.key} className="zw-analytics__funnel-step">
          <div className="zw-analytics__funnel-card">
            <span className="zw-analytics__funnel-card-label">{step.label}</span>
            <strong>{step.value.toLocaleString(loc)}</strong>
          </div>
          {i < dropoffs.length && dropoffs[i] != null && (
            <p className="zw-analytics__funnel-drop">
              {labels.dropoff.replace('{{pct}}', String(dropoffs[i]))}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export function HostAnalyticsPanel() {
  const { m, locale, t } = useI18n();
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [data, setData] = useState<HostAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('revenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [exporting, setExporting] = useState(false);
  const [perfOpen, togglePerf] = usePersistedOpen(LS_PERF, false);
  const [funnelOpen, toggleFunnel] = usePersistedOpen(LS_FUNNEL, false);
  const [tableOpen, toggleTable] = usePersistedOpen(LS_LISTINGS, false);

  const load = () => {
    setLoading(true);
    setError(null);
    staysApi
      .hostAnalytics({
        period,
        from: period === 'custom' ? customFrom || undefined : undefined,
        to: period === 'custom' ? customTo || undefined : undefined,
      })
      .then((r) => setData(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (period === 'custom' && (!customFrom || !customTo)) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, customFrom, customTo]);

  const listings = useMemo(() => {
    const rows = [...(data?.listings ?? [])];
    rows.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      const an = Number(av);
      const bn = Number(bv);
      return sortDir === 'asc' ? an - bn : bn - an;
    });
    return rows;
  }, [data, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'title' ? 'asc' : 'desc');
    }
  };

  const onExport = async () => {
    setExporting(true);
    try {
      await staysApi.downloadHostTransactionsCsv({
        period,
        from: period === 'custom' ? customFrom || undefined : undefined,
        to: period === 'custom' ? customTo || undefined : undefined,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : m.analytics.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const sourceLabels: Record<string, string> = {
    search: m.analytics.sourceSearch,
    wishlist: m.analytics.sourceWishlist,
    direct: m.analytics.sourceDirect,
  };

  const periodControls = (
    <div className="zw-analytics__controls">
      <div className="zw-analytics__periods" role="group" aria-label={m.analytics.periodLabel}>
        {(['7d', '30d', 'ytd', 'custom'] as const).map((p) => (
          <button
            key={p}
            type="button"
            className={`zw-analytics__period${period === p ? ' is-active' : ''}`}
            onClick={() => setPeriod(p)}
          >
            {p === '7d'
              ? m.analytics.period7d
              : p === '30d'
                ? m.analytics.period30d
                : p === 'ytd'
                  ? m.analytics.periodYtd
                  : m.analytics.periodCustom}
          </button>
        ))}
      </div>
      {period === 'custom' && (
        <div className="zw-analytics__custom">
          <label>
            {m.analytics.from}
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
          </label>
          <label>
            {m.analytics.to}
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
          </label>
        </div>
      )}
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={exporting || loading}
        onClick={() => void onExport()}
      >
        {exporting ? m.analytics.exporting : m.analytics.exportCsv}
      </button>
    </div>
  );

  return (
    <div className="zw-analytics">
      <DashCollapsible
        id="zw-analytics-perf"
        title={m.analytics.title}
        lead={m.analytics.subtitle}
        open={perfOpen}
        onToggle={togglePerf}
      >
        <div className="zw-analytics__toolbar">{periodControls}</div>

        {data?.period && (
          <p className="muted zw-analytics__range">
            {formatJalaliShort(data.period.from)} — {formatJalaliShort(data.period.to)}
          </p>
        )}

        {loading && <p className="muted">{m.analytics.loading}</p>}
        {error && !loading && <p className="error">{error}</p>}

        {!loading && data && (
          <>
            <div className="zw-analytics__stats">
              <div className="zw-analytics__stat">
                <span>{m.analytics.totalEarnings}</span>
                <strong>{formatMoney(data.stats.net_earnings, locale)}</strong>
                <small>
                  {m.analytics.gross}: {formatMoney(data.stats.gross_earnings, locale)}
                </small>
              </div>
              <div className="zw-analytics__stat">
                <span>{m.analytics.occupancy}</span>
                <strong>{pct(data.stats.occupancy_rate, locale)}</strong>
              </div>
              <div className="zw-analytics__stat">
                <span>{m.analytics.avgNightly}</span>
                <strong>{formatMoney(data.stats.avg_nightly_rate, locale)}</strong>
              </div>
              <div className="zw-analytics__stat">
                <span>{m.analytics.responseRate}</span>
                <strong>{pct(data.stats.response_rate, locale)}</strong>
              </div>
            </div>

            <div className="zw-analytics__charts">
              <article className="zw-analytics__panel">
                <h3>{m.analytics.earningsChart}</h3>
                <EarningsChart series={data.earnings_series} locale={locale} />
              </article>
              <article className="zw-analytics__panel">
                <h3>{m.analytics.sourcesChart}</h3>
                <SourcesPie sources={data.booking_sources} labels={sourceLabels} />
              </article>
            </div>
          </>
        )}
      </DashCollapsible>

      <DashCollapsible
        id="zw-analytics-funnel"
        title={m.analytics.funnelChart}
        open={funnelOpen}
        onToggle={toggleFunnel}
      >
        {loading && <p className="muted">{m.analytics.loading}</p>}
        {!loading && data && (
          <FunnelChart
            funnel={data.funnel}
            locale={locale}
            labels={{
              views: m.analytics.funnelViews,
              wishlist: m.analytics.funnelWishlist,
              requests: m.analytics.funnelRequests,
              confirmed: m.analytics.funnelConfirmed,
              dropoff: m.analytics.funnelDropoff,
            }}
          />
        )}
      </DashCollapsible>

      <DashCollapsible
        id="zw-analytics-listings"
        title={m.analytics.listingsTable}
        lead={m.analytics.listingsHint}
        open={tableOpen}
        onToggle={toggleTable}
      >
        {loading && <p className="muted">{m.analytics.loading}</p>}
        {!loading && data && (
          <div className="zw-analytics__table-wrap">
            {listings.length === 0 ? (
              <p className="muted">{m.analytics.noListings}</p>
            ) : (
              <table className="zw-analytics__table">
                <thead>
                  <tr>
                    {(
                      [
                        ['title', m.analytics.colListing],
                        ['views', m.analytics.colViews],
                        ['bookings', m.analytics.colBookings],
                        ['revenue', m.analytics.colRevenue],
                        ['rating', m.analytics.colRating],
                      ] as const
                    ).map(([key, label]) => (
                      <th key={key}>
                        <button type="button" className="zw-analytics__sort" onClick={() => toggleSort(key)}>
                          {label}
                          {sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {listings.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <Link to={`/listing/${row.id}`}>{row.title}</Link>
                      </td>
                      <td>{row.views.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</td>
                      <td>{row.bookings.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</td>
                      <td>{formatMoney(row.revenue, locale)}</td>
                      <td>
                        {row.rating > 0
                          ? t(m.analytics.ratingValue, {
                              rating: row.rating.toFixed(1),
                              count: row.review_count,
                            })
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </DashCollapsible>
    </div>
  );
}
