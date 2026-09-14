import { useCurrency, type CurrencyCode } from '../context/CurrencyContext';
import { useI18n, type LocaleCode } from '../i18n/LocaleContext';
import { isWizardRoute } from './becomeHost/wizardRoutes';
import { useLocation } from 'react-router-dom';

const LANG_OPTIONS: Array<{ code: LocaleCode; native: string; hint: string }> = [
  { code: 'fa', native: 'فارسی', hint: 'Persian · RTL' },
  { code: 'en', native: 'English', hint: 'English · LTR' },
];

const CURRENCY_OPTIONS: CurrencyCode[] = ['irr', 'usd', 'eur'];

/** Language + currency picker (used in account settings and standalone page). */
export function LanguagesPanel({ embedded }: { embedded?: boolean }) {
  const { pathname } = useLocation();
  const { locale, setLocale, m } = useI18n();
  const { currency, setCurrency } = useCurrency();
  const wizardLocked = isWizardRoute(pathname);
  const langOptions = wizardLocked ? LANG_OPTIONS.filter((o) => o.code === 'fa') : LANG_OPTIONS;

  const currencyLabel = (code: CurrencyCode) => {
    if (code === 'usd') return m.currency.usd;
    if (code === 'eur') return m.currency.eur;
    return m.currency.irr;
  };

  return (
    <div className={embedded ? 'zw-acct-settings-panel' : 'languages-page'}>
      {!embedded && (
        <header className="languages-page__head">
          <h1>{m.lang.title}</h1>
          <p className="muted">{m.lang.subtitle}</p>
        </header>
      )}

      <div className="languages-page__list" role="list">
        {langOptions.map((opt) => {
          const active = locale === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              role="listitem"
              className={`languages-page__option${active ? ' is-active' : ''}`}
              onClick={() => setLocale(opt.code)}
              aria-pressed={active}
            >
              <span className="languages-page__native">{opt.native}</span>
              <span className="languages-page__hint muted">{opt.hint}</span>
              {active && <span className="languages-page__badge">{m.lang.current}</span>}
            </button>
          );
        })}
      </div>

      <section className="languages-page__currency" aria-labelledby={embedded ? 'currency-heading-embed' : 'currency-heading'}>
        <h2 id={embedded ? 'currency-heading-embed' : 'currency-heading'}>{m.currency.title}</h2>
        <p className="muted">{m.currency.subtitle}</p>
        <div className="languages-page__list" role="list">
          {CURRENCY_OPTIONS.map((code) => {
            const active = currency === code;
            return (
              <button
                key={code}
                type="button"
                role="listitem"
                className={`languages-page__option${active ? ' is-active' : ''}`}
                onClick={() => setCurrency(code)}
                aria-pressed={active}
              >
                <span className="languages-page__native">{currencyLabel(code)}</span>
                <span className="languages-page__hint muted">{code.toUpperCase()}</span>
                {active && <span className="languages-page__badge">{m.lang.current}</span>}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
