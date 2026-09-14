import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCurrency, type CurrencyCode } from '../context/CurrencyContext';
import { useI18n, type LocaleCode } from '../i18n/LocaleContext';
import { isWizardRoute } from './becomeHost/wizardRoutes';
import { IconGlobe } from './icons/SabatIcons';

/** Globe control: language + presentation currency + link to full page. */
export function LanguageMenu() {
  const { pathname } = useLocation();
  const { locale, setLocale, m } = useI18n();
  const { currency, setCurrency } = useCurrency();
  const wizardLocked = isWizardRoute(pathname);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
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

  const pickLocale = (code: LocaleCode) => {
    setLocale(code);
    setOpen(false);
  };

  const pickCurrency = (code: CurrencyCode) => {
    setCurrency(code);
    setOpen(false);
  };

  const currencyLabel = (code: CurrencyCode) => {
    if (code === 'usd') return m.currency.usd;
    if (code === 'eur') return m.currency.eur;
    return m.currency.irr;
  };

  return (
    <div className="lang-menu" ref={ref}>
      <button
        type="button"
        className={`zw-header__globe lang-menu__btn${open ? ' is-open' : ''}`}
        aria-label={m.lang.globe}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <IconGlobe size={18} />
      </button>
      {open && (
        <div className="lang-menu__panel" role="menu">
          <p className="lang-menu__section muted">{m.lang.title}</p>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={locale === 'fa'}
            className={`lang-menu__item${locale === 'fa' ? ' is-active' : ''}`}
            onClick={() => pickLocale('fa')}
          >
            {m.lang.fa}
          </button>
          {!wizardLocked && (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={locale === 'en'}
              className={`lang-menu__item${locale === 'en' ? ' is-active' : ''}`}
              onClick={() => pickLocale('en')}
            >
              {m.lang.en}
            </button>
          )}
          <p className="lang-menu__section muted">{m.currency.title}</p>
          {(['irr', 'usd', 'eur'] as CurrencyCode[]).map((code) => (
            <button
              key={code}
              type="button"
              role="menuitemradio"
              aria-checked={currency === code}
              className={`lang-menu__item${currency === code ? ' is-active' : ''}`}
              onClick={() => pickCurrency(code)}
            >
              {currencyLabel(code)}
            </button>
          ))}
          <Link
            to="/account-settings/languages"
            className="lang-menu__more"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            {m.lang.title}…
          </Link>
        </div>
      )}
    </div>
  );
}
