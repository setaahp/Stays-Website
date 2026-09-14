import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ChevronDown, CircleHelp, Gift, Search } from 'lucide-react';
import { staysApi, type CohostInvite, type GiftCard, type ReferInfo } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';
import { isDemoChromeEnabled } from '../config/launchScope';

type FaqCategory = 'booking' | 'payment' | 'hosting' | 'account' | 'safety';

const CATEGORY_IDS: FaqCategory[] = ['booking', 'payment', 'hosting', 'account', 'safety'];

export function HelpPage() {
  const { m } = useI18n();
  const [query, setQuery] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const triggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORY_IDS.flatMap((id) => {
      const label = m.help.categories[id];
      const faqs = m.help.faqs[id] ?? [];
      return faqs
        .filter((f) => !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q))
        .map((f, i) => ({ id, label, key: `${id}-${i}`, q: f.q, a: f.a }));
    });
  }, [m, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const item of items) {
      const list = map.get(item.id) ?? [];
      list.push(item);
      map.set(item.id, list);
    }
    return map;
  }, [items]);

  const flatKeys = useMemo(() => items.map((i) => i.key), [items]);

  useEffect(() => {
    if (openKey && !flatKeys.includes(openKey)) setOpenKey(null);
  }, [flatKeys, openKey]);

  const focusKey = (key: string) => {
    triggerRefs.current.get(key)?.focus();
  };

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>, key: string) => {
    const idx = flatKeys.indexOf(key);
    if (idx < 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = flatKeys[(idx + 1) % flatKeys.length];
      if (next) focusKey(next);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = flatKeys[(idx - 1 + flatKeys.length) % flatKeys.length];
      if (prev) focusKey(prev);
    } else if (e.key === 'Home') {
      e.preventDefault();
      const first = flatKeys[0];
      if (first) focusKey(first);
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = flatKeys[flatKeys.length - 1];
      if (last) focusKey(last);
    }
  };

  return (
    <div className="container page zw-help-page">
      <header className="zw-help-page__hero">
        <div className="zw-help-page__icon" aria-hidden>
          <CircleHelp size={28} strokeWidth={1.75} />
        </div>
        <h1 className="zw-help-page__title">{m.help.title}</h1>
        <p className="zw-help-page__subtitle">{m.help.subtitle}</p>
        <p className="zw-help-page__lead muted">{m.help.lead}</p>
      </header>

      <div className="zw-help-page__search-wrap">
        <Search className="zw-help-page__search-icon" size={20} strokeWidth={1.75} aria-hidden />
        <input
          className="input zw-help-page__search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={m.help.search}
          aria-label={m.help.search}
          type="search"
        />
      </div>

      {items.length === 0 && <p className="zw-help-page__empty muted">{m.help.searchEmpty}</p>}

      {CATEGORY_IDS.map((catId) => {
        const catItems = grouped.get(catId);
        if (!catItems?.length) return null;
        return (
          <section key={catId} className="zw-help-page__section" aria-labelledby={`help-cat-${catId}`}>
            <h2 id={`help-cat-${catId}`} className="zw-help-page__cat">
              {m.help.categories[catId]}
            </h2>
            <div className="zw-help-accordion">
              {catItems.map((item) => {
                const isOpen = openKey === item.key;
                const panelId = `help-panel-${item.key}`;
                return (
                  <div
                    key={item.key}
                    className={`zw-help-accordion__item${isOpen ? ' is-open' : ''}`}
                  >
                    <h3 className="zw-help-accordion__heading">
                      <button
                        type="button"
                        className="zw-help-accordion__trigger"
                        id={`help-trigger-${item.key}`}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        ref={(el) => {
                          if (el) triggerRefs.current.set(item.key, el);
                          else triggerRefs.current.delete(item.key);
                        }}
                        onClick={() => setOpenKey(isOpen ? null : item.key)}
                        onKeyDown={(e) => onTriggerKeyDown(e, item.key)}
                      >
                        <span className="zw-help-accordion__q">{item.q}</span>
                        <ChevronDown
                          className="zw-help-accordion__chevron"
                          size={20}
                          strokeWidth={2}
                          aria-hidden
                        />
                      </button>
                    </h3>
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={`help-trigger-${item.key}`}
                      aria-hidden={!isOpen}
                      className="zw-help-accordion__panel"
                    >
                      <div className="zw-help-accordion__panel-inner">
                        <p>{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="zw-help-callout">
              <div className="zw-help-callout__text">
                <strong>{m.help.calloutTitle}</strong>
                <p>{m.help.calloutBody}</p>
              </div>
              <Link to="/messages" className="btn zw-help-callout__btn">
                {m.help.contactSupport}
              </Link>
            </div>
          </section>
        );
      })}

      <Link to="/" className="zw-help-page__home">
        {m.placeholder.backHome}
      </Link>
    </div>
  );
}

export function GiftCardsPage() {
  const { m } = useI18n();
  const [amount, setAmount] = useState('500000');
  const [issued, setIssued] = useState<GiftCard | null>(null);
  const [mine, setMine] = useState<GiftCard[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isDemoChromeEnabled()) return;
    staysApi.myGiftCards().then((r) => setMine(r.data)).catch(() => {});
  }, [issued]);

  if (!isDemoChromeEnabled()) {
    return <Navigate to="/" replace />;
  }

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      const res = await staysApi.createGiftCard(Number(amount) || 500000);
      setIssued(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page zw-gift-page">
      <header className="zw-gift-page__hero">
        <div className="zw-account-icon" aria-hidden>
          <Gift size={24} strokeWidth={1.75} />
        </div>
        <h1>{m.gift.title}</h1>
        <p className="muted">{m.gift.subtitle}</p>
      </header>

      <p className="zw-demo-banner">{m.gift.warning}</p>

      <section className="zw-gift-card-panel">
        <div className="zw-gift-visual" aria-hidden>
          <span className="zw-gift-visual__brand">ساباط</span>
          <span className="zw-gift-visual__label">Gift Card</span>
        </div>
        <div className="zw-gift-form">
          <label className="zw-gift-form__field">
            <span>{m.gift.amount}</span>
            <input
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="numeric"
              dir="ltr"
            />
            <span className="muted zw-gift-form__hint">{m.gift.amountHint}</span>
          </label>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void buy()}>
            {m.gift.buy}
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      </section>

      {issued && (
        <div className="zw-gift-result">
          <p className="muted">{m.gift.yourCode}</p>
          <code className="zw-gift-code">{issued.code}</code>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => void navigator.clipboard?.writeText(issued.code)}
          >
            {m.gift.copyCode}
          </button>
          <p className="muted">{m.gift.note}</p>
        </div>
      )}

      {mine.length > 0 && (
        <section className="zw-gift-mine">
          <h2>{m.gift.mine}</h2>
          <ul className="zw-gift-mine__list">
            {mine.map((g) => (
              <li key={g.id} className="zw-gift-mine__item">
                <code>{g.code}</code>
                <strong>{Number(g.amount).toLocaleString('fa-IR')} تومان</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function CohostPage() {
  const { m } = useI18n();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'calendar' | 'messages'>('calendar');
  const [invites, setInvites] = useState<CohostInvite[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => staysApi.listCohostInvites().then((r) => setInvites(r.data));

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  async function submit() {
    setError(null);
    try {
      await staysApi.createCohostInvite({ email, role });
      setEmail('');
      setHint(m.cohost.sent);
      window.setTimeout(() => setHint(null), 2500);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="container page">
      <h1>{m.cohost.title}</h1>
      <p className="muted">{m.cohost.subtitle}</p>
      <div className="zw-settings" style={{ maxWidth: 420 }}>
        <label className="zw-settings__row">
          {m.cohost.email}
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="zw-settings__row">
          {m.cohost.role}
          <select className="input" value={role} onChange={(e) => setRole(e.target.value as 'calendar' | 'messages')}>
            <option value="calendar">{m.cohost.roleCalendar}</option>
            <option value="messages">{m.cohost.roleMessages}</option>
          </select>
        </label>
        <button type="button" className="btn btn-primary" disabled={!email.trim()} onClick={() => void submit()}>
          {m.cohost.cta}
        </button>
        {hint && <p className="zw-success-hint">{hint}</p>}
        {error && <p className="error">{error}</p>}
      </div>
      <h2 style={{ marginTop: 32 }}>{m.cohost.list}</h2>
      {invites.length === 0 && <p className="muted">{m.cohost.empty}</p>}
      <ul>
        {invites.map((i) => (
          <li key={i.id}>
            {i.email} · {i.role === 'calendar' ? m.cohost.roleCalendar : m.cohost.roleMessages} · {i.status}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReferHostPage() {
  const { m, t } = useI18n();
  const [info, setInfo] = useState<ReferInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    staysApi
      .getReferInfo()
      .then((r) => setInfo(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const fullUrl = info ? `${window.location.origin}/stays${info.path}` : '';

  return (
    <div className="container page">
      <h1>{m.refer.title}</h1>
      <p className="muted">{m.refer.subtitle}</p>
      {error && <p className="error">{error}</p>}
      {info && (
        <>
          <p className="muted">{t(m.refer.successCount, { count: info.success_count })}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              await navigator.clipboard?.writeText(fullUrl);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2500);
            }}
          >
            {m.refer.cta}
          </button>
          {copied && <p className="zw-success-hint">{m.refer.copied}</p>}
          <p className="muted" style={{ marginTop: 12, wordBreak: 'break-all' }}>
            {fullUrl}
          </p>
        </>
      )}
    </div>
  );
}
