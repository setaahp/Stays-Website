import { useEffect, useState } from 'react';
import { SabatWordmark } from './SabatLogo';
import { SearchBar } from './SearchBar';
import { useI18n } from '../i18n/LocaleContext';

/** Home hero — chrome lives in Header; brand + Airbnb-like search. */
export function SabatHero() {
  const { m } = useI18n();
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const startJourney = () => {
    document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section className={`sabat-landing${entered ? ' is-entered' : ''}`} aria-label="شروع سفر">
      <div className="sabat-landing__grid">
        <div className="sabat-landing__copy">
          <div className="sabat-landing__brand sabat-landing__stage sabat-landing__stage--logo">
            <h1 className="visually-hidden">{m.brand.name}</h1>
            <SabatWordmark className="sabat-landing__logo" size={128} />
          </div>

          <p className="sabat-landing__tagline sabat-landing__stage sabat-landing__stage--tagline">
            {m.brand.tagline}
          </p>

          <div className="sabat-landing__divider sabat-landing__stage sabat-landing__stage--divider" aria-hidden>
            <span />
            <i />
            <span />
          </div>

          <p className="sabat-landing__lead sabat-landing__stage sabat-landing__stage--lead">
            با ساباط، اقامتگاه‌های خاص و تجربه‌های محلی را در دل طبیعت و فرهنگ ایران کشف کنید.
          </p>

          <div className="sabat-landing__stage sabat-landing__stage--cta">
            <button type="button" className="btn btn-primary sabat-landing__cta" onClick={startJourney}>
              شروع سفر
            </button>
          </div>

          <div className="sabat-landing__search-wrap sabat-landing__stage sabat-landing__stage--search">
            <SearchBar large />
          </div>
        </div>
      </div>

      <a href="#explore" className="sabat-landing__scroll">
        <span>پایین برو</span>
        <span aria-hidden>⌄</span>
      </a>
    </section>
  );
}
