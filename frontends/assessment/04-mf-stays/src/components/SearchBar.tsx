import { useEffect, useRef, useState, type FormEvent } from 'react';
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

type Segment = 'where' | 'when' | 'who';

const RECENT_KEY = 'stays_recent_destinations';

type Props = {
  initial?: {
    city?: string;
    check_in?: string;
    check_out?: string;
    guests?: string;
    adults?: string;
    children?: string;
    infants?: string;
    pets?: string;
    offering_type?: string;
  };
  compact?: boolean;
  stuck?: boolean;
};

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M16 16l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function formatShortRange(checkIn: string, checkOut: string) {
  if (checkIn && checkOut) return `${formatJalaliShort(checkIn)} – ${formatJalaliShort(checkOut)}`;
  if (checkIn) return `${formatJalaliShort(checkIn)} – تاریخ خروج`;
  return 'تاریخ را انتخاب کن';
}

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

export type { GuestCounts } from './GuestCountsPicker';

export function SearchBar({ initial, compact, stuck }: Props) {
  const nav = useNavigate();
  const barRef = useRef<HTMLFormElement>(null);
  const [city, setCity] = useState(initial?.city ?? '');
  const [checkIn, setCheckIn] = useState(initial?.check_in ?? '');
  const [checkOut, setCheckOut] = useState(initial?.check_out ?? '');
  const [counts, setCounts] = useState<GuestCounts>({
    adults: Number(initial?.adults ?? initial?.guests ?? 1) || 1,
    children: Number(initial?.children ?? 0) || 0,
    infants: Number(initial?.infants ?? 0) || 0,
    pets: Number(initial?.pets ?? 0) || 0,
  });
  const [active, setActive] = useState<Segment | null>(null);
  const [destinations, setDestinations] = useState<{ popular: DestinationSuggestion[]; browse: DestinationSuggestion[] }>({
    popular: [],
    browse: [],
  });
  const [recent, setRecent] = useState<DestinationSuggestion[]>(loadRecent);
  const todayJ = todayJalali();
  const [calYear, setCalYear] = useState(todayJ.year);
  const [calMonth, setCalMonth] = useState(todayJ.month);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setActive(null);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (active !== 'where') return;
    const t = window.setTimeout(() => {
      staysApi
        .destinations(city)
        .then((r) => setDestinations(r.data))
        .catch(() => setDestinations({ popular: [], browse: [] }));
    }, city ? 200 : 0);
    return () => window.clearTimeout(t);
  }, [active, city]);

  const onSelectDate = (date: string) => {
    const next = selectDateRange(date, checkIn, checkOut);
    setCheckIn(next.checkIn);
    setCheckOut(next.checkOut);
    if (next.completed) setActive('who');
  };

  const pickDestination = (dest: DestinationSuggestion) => {
    setCity(dest.city);
    pushRecent(dest);
    setRecent(loadRecent());
    setActive('when');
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
    if (
      initial?.offering_type === 'home' ||
      initial?.offering_type === 'experience' ||
      initial?.offering_type === 'service'
    ) {
      q.set('offering_type', initial.offering_type);
    }
    setActive(null);
    nav(`/search?${q.toString()}`);
  };

  const expanded = active != null;

  return (
    <form
      ref={barRef}
      onSubmit={submit}
      className={[
        'search-bar',
        compact ? 'search-bar--compact' : '',
        stuck ? 'search-bar--stuck' : '',
        expanded ? 'search-bar--expanded' : 'search-bar--idle',
        expanded ? `search-bar--focus-${active}` : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="search-bar__segments">
        <div
          className={`search-bar__wrap search-bar__wrap--where${active === 'where' ? ' is-active' : ''}`}
          data-segment="where"
        >
          <button
            type="button"
            className={`search-bar__segment search-bar__segment--where${active === 'where' ? ' is-active' : ''}`}
            onClick={() => setActive('where')}
          >
            <span className="search-bar__label">مقصد</span>
            {active === 'where' ? (
              <input
                className="search-bar__input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="کجا؟"
                autoFocus
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className="search-bar__value">{city || 'کجا؟'}</span>
            )}
          </button>
          {active === 'where' && (
            <div className="search-bar__popover search-bar__popover--where">
              {recent.length > 0 && !city && (
                <section className="dest-suggest">
                  <h3 className="dest-suggest__title">جستجوهای اخیر</h3>
                  <ul className="dest-suggest__list">
                    {recent.map((d) => (
                      <li key={`${d.city}-${d.country}`}>
                        <button type="button" className="dest-suggest__item" onClick={() => pickDestination(d)}>
                          <span>{d.label}</span>
                          <span className="muted">{d.listing_count} اقامتگاه</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {destinations.popular.length > 0 && (
                <section className="dest-suggest">
                  <h3 className="dest-suggest__title">{city ? 'نتایج نزدیک' : 'مقصدهای محبوب'}</h3>
                  <ul className="dest-suggest__list">
                    {(city ? destinations.browse : destinations.popular).map((d) => (
                      <li key={`${d.city}-${d.country}`}>
                        <button type="button" className="dest-suggest__item" onClick={() => pickDestination(d)}>
                          <span>{d.label}</span>
                          <span className="muted">
                            {d.booking_count > 0
                              ? `${d.booking_count} رزرو`
                              : `${d.listing_count} اقامتگاه`}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {!city && destinations.browse.length > destinations.popular.length && (
                <section className="dest-suggest">
                  <h3 className="dest-suggest__title">همهٔ شهرها</h3>
                  <ul className="dest-suggest__list dest-suggest__list--compact">
                    {destinations.browse.slice(6).map((d) => (
                      <li key={`all-${d.city}-${d.country}`}>
                        <button type="button" className="dest-suggest__item" onClick={() => pickDestination(d)}>
                          <span>{d.city}</span>
                          <span className="muted">{d.listing_count}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>

        <div
          className={`search-bar__wrap search-bar__wrap--when${active === 'when' ? ' is-active' : ''}`}
          data-segment="when"
        >
          <button
            type="button"
            className={`search-bar__segment search-bar__segment--when${active === 'when' ? ' is-active' : ''}`}
            onClick={() => setActive('when')}
          >
            <span className="search-bar__label">تاریخ</span>
            <span className="search-bar__value">{formatShortRange(checkIn, checkOut)}</span>
          </button>
          {active === 'when' && (
            <div className="search-bar__popover search-bar__popover--calendar">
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
            </div>
          )}
        </div>

        <div
          className={`search-bar__wrap search-bar__wrap--who${active === 'who' ? ' is-active' : ''}`}
          data-segment="who"
        >
          <button
            type="button"
            className={`search-bar__segment search-bar__segment--who${active === 'who' ? ' is-active' : ''}`}
            onClick={() => setActive('who')}
          >
            <span className="search-bar__label">همراهان</span>
            <span className="search-bar__value">{formatWhoLabel(counts)}</span>
          </button>
          {active === 'who' && (
            <div className="search-bar__popover search-bar__popover--who">
              <GuestCountsPanel counts={counts} onChange={setCounts} />
            </div>
          )}
        </div>
      </div>

      <button
        type="submit"
        className={`search-bar__btn btn btn-primary${expanded ? ' search-bar__btn--expanded' : ''}`}
        aria-label="جستجو"
      >
        <SearchIcon />
        {expanded && <span className="search-bar__btn-label">بزن بریم</span>}
      </button>
    </form>
  );
}
