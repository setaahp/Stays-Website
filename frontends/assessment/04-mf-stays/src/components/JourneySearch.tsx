import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { staysApi, type DestinationSuggestion } from '../api/client';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { selectDateRange } from '../utils/dateSelection';
import { formatJalaliShort, todayJalali } from '../utils/jalaali';
import {
  formatWhoLabel,
  GuestCountsPanel,
  totalPayingGuests,
  type GuestCounts,
} from './GuestCountsPicker';
import { IconSearch } from './icons/SabatIcons';
import { getMessages, useI18n } from '../i18n/LocaleContext';

type Step = 'where' | 'when' | 'who';

const RECENT_KEY = 'stays_recent_destinations';

function loadRecent(): DestinationSuggestion[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as DestinationSuggestion[]) : [];
  } catch {
    return [];
  }
}

function pushRecent(dest: DestinationSuggestion) {
  const next = [dest, ...loadRecent().filter((d) => d.city !== dest.city || d.country !== dest.country)].slice(
    0,
    5,
  );
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

function formatShortRange(checkIn: string, checkOut: string) {
  const m = getMessages();
  if (checkIn && checkOut) return `${formatJalaliShort(checkIn)} – ${formatJalaliShort(checkOut)}`;
  if (checkIn) return `${formatJalaliShort(checkIn)} – ${m.search.addDates}`;
  return m.search.addDates;
}

const STEPS: Step[] = ['where', 'when', 'who'];

export function JourneySearch() {
  const { m, t } = useI18n();
  const nav = useNavigate();
  const [step, setStep] = useState<Step>('where');
  const [city, setCity] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [counts, setCounts] = useState<GuestCounts>({
    adults: 1,
    children: 0,
    infants: 0,
    pets: 0,
  });
  const [destinations, setDestinations] = useState<{
    popular: DestinationSuggestion[];
    browse: DestinationSuggestion[];
  }>({ popular: [], browse: [] });
  const [recent, setRecent] = useState<DestinationSuggestion[]>(loadRecent);
  const todayJ = todayJalali();
  const [calYear, setCalYear] = useState(todayJ.year);
  const [calMonth, setCalMonth] = useState(todayJ.month);

  useEffect(() => {
    if (step !== 'where') return;
    const timer = window.setTimeout(() => {
      staysApi
        .destinations(city)
        .then((r) => setDestinations(r.data))
        .catch(() => setDestinations({ popular: [], browse: [] }));
    }, city ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [step, city]);

  const stepIndex = STEPS.indexOf(step);

  const pickDestination = (dest: DestinationSuggestion) => {
    setCity(dest.city);
    pushRecent(dest);
    setRecent(loadRecent());
    setStep('when');
  };

  const onSelectDate = (date: string) => {
    const next = selectDateRange(date, checkIn, checkOut);
    setCheckIn(next.checkIn);
    setCheckOut(next.checkOut);
    if (next.completed) setStep('who');
  };

  const goNext = () => {
    if (step === 'where' && city.trim()) setStep('when');
    else if (step === 'when' && checkIn && checkOut) setStep('who');
  };

  const goBack = () => {
    if (step === 'when') setStep('where');
    else if (step === 'who') setStep('when');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = new URLSearchParams();
    if (city) q.set('city', city);
    if (checkIn) q.set('check_in', checkIn);
    if (checkOut) q.set('check_out', checkOut);
    const guests = totalPayingGuests(counts);
    q.set('guests', String(Math.max(1, guests)));
    q.set('adults', String(counts.adults));
    q.set('children', String(counts.children));
    q.set('infants', String(counts.infants));
    q.set('pets', String(counts.pets));
    nav(`/search?${q.toString()}`);
  };

  return (
    <form className="sabat-search" onSubmit={submit}>
      <h2 className="sabat-journey__question">{m.search.question}</h2>
      <div className="sabat-search__steps" aria-hidden>
        {STEPS.map((s, i) => (
          <span
            key={s}
            className={`sabat-search__step-dot${i === stepIndex ? ' is-active' : ''}${
              i < stepIndex ? ' is-done' : ''
            }`}
          />
        ))}
      </div>

      <div className="sabat-search__panel" key={step}>
        {step === 'where' && (
          <>
            <label className="sabat-search__label" htmlFor="journey-city">
              {m.search.where}
            </label>
            <input
              id="journey-city"
              className="input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={m.search.wherePlaceholder}
              autoFocus
            />
            {recent.length > 0 && !city && (
              <section className="dest-suggest" style={{ marginTop: 16 }}>
                <h3 className="dest-suggest__title">{m.search.recent}</h3>
                <ul className="dest-suggest__list">
                  {recent.map((d) => (
                    <li key={`${d.city}-${d.country}`}>
                      <button type="button" className="dest-suggest__item" onClick={() => pickDestination(d)}>
                        <span>{d.label}</span>
                        <span className="muted">{t(m.search.staysCount, { count: d.listing_count })}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {destinations.popular.length > 0 && (
              <section className="dest-suggest" style={{ marginTop: 16 }}>
                <h3 className="dest-suggest__title">
                  {city ? m.search.matching : m.search.popular}
                </h3>
                <ul className="dest-suggest__list">
                  {(city ? destinations.browse : destinations.popular).map((d) => (
                    <li key={`${d.city}-${d.country}`}>
                      <button type="button" className="dest-suggest__item" onClick={() => pickDestination(d)}>
                        <span>{d.label}</span>
                        <span className="muted">
                          {d.booking_count > 0
                            ? t(m.search.bookingsCount, { count: d.booking_count })
                            : t(m.search.staysCount, { count: d.listing_count })}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        {step === 'when' && (
          <>
            <span className="sabat-search__label">{m.search.when}</span>
            <p className="muted" style={{ marginTop: 0 }}>
              {formatShortRange(checkIn, checkOut)}
              {city ? ` · ${city}` : ''}
            </p>
            <AvailabilityCalendar
              year={calYear}
              month={calMonth}
              months={1}
              days={{}}
              variant="guest"
              showLegend={false}
              selectable
              compact
              checkIn={checkIn}
              checkOut={checkOut}
              onMonthChange={(y, m) => {
                setCalYear(y);
                setCalMonth(m);
              }}
              onSelectDate={onSelectDate}
            />
          </>
        )}

        {step === 'who' && (
          <>
            <span className="sabat-search__label">{m.search.who}</span>
            <p className="muted" style={{ marginTop: 0 }}>
              {formatWhoLabel(counts)}
            </p>
            <GuestCountsPanel counts={counts} onChange={setCounts} />
          </>
        )}
      </div>

      <div className="sabat-search__actions">
        {step !== 'where' ? (
          <button type="button" className="btn btn-ghost" onClick={goBack}>
            {m.search.back}
          </button>
        ) : (
          <span />
        )}
        {step !== 'who' ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={goNext}
            disabled={step === 'where' ? !city.trim() : !(checkIn && checkOut)}
          >
            {m.search.next}
          </button>
        ) : (
          <button type="submit" className="btn btn-primary">
            <IconSearch size={20} />
            {m.search.submit}
          </button>
        )}
      </div>
    </form>
  );
}
