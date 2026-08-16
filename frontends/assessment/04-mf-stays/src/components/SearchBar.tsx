import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { motion, type MotionValue } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { staysApi, type DestinationSuggestion } from '../api/client';
import { SearchDatePanel } from './SearchDatePanel';
import { formatSummaryDates } from '../utils/searchDates';
import {
  formatWhoLabel,
  GuestCountsPanel,
  totalPayingGuests,
  type GuestCounts,
} from './GuestCountsPicker';
import {
  criteriaFromSearchParams,
  guestCountsFromCriteria,
  searchParamsFromCriteria,
  type FlexibilityDays,
} from '../utils/searchParams';
import type { FlexTrip } from '../utils/searchDates';
import {
  geocodePlacesDebounced,
  reverseGeocodeCity,
  type GeocodingResult,
} from '../utils/mapboxGeocoding';
import { getLocaleCode, getMessages, useI18n } from '../i18n/LocaleContext';
import { t } from '../i18n/fa';
import { IconCompass, IconMapPin, IconSearch } from '../design-system/icons';

type Segment = 'where' | 'when' | 'who';

const RECENT_KEY = 'stays_recent_destinations';
const MORPH_MS = 0.22;

/** Shared timing for expand/collapse morph + header placement transitions. */
export const SEARCH_BAR_MORPH_TRANSITION = {
  duration: MORPH_MS,
  ease: [0.4, 0, 0.2, 1] as const,
};

type Props = {
  initial?: {
    city?: string;
    location?: string;
    check_in?: string;
    check_out?: string;
    checkin?: string;
    checkout?: string;
    guests?: string;
    adults?: string;
    children?: string;
    infants?: string;
    pets?: string;
    flexibility?: string;
    flex_trip?: string;
    offering_type?: string;
  };
  compact?: boolean;
  stuck?: boolean;
  large?: boolean;
  /** Sync edits to URL (header on /search). */
  syncUrl?: boolean;
  /** Page scrolled past collapse threshold (~100px). */
  pageScrolled?: boolean;
  /** Shared-element id for FLIP placement morph (home hero ↔ header). */
  layoutId?: string;
  /** Home hero: scale/maxWidth driven by scroll motion values (no tween). */
  scrollLinkedMorph?: boolean;
  scrollScale?: MotionValue<number>;
  scrollMaxWidth?: MotionValue<number>;
};

function formatDateRange(checkIn: string, checkOut: string) {
  const m = getMessages();
  const locale = getLocaleCode() === 'fa' ? 'fa' : 'en';
  if (checkIn || checkOut) return formatSummaryDates(checkIn, checkOut, locale) || m.search.addDates;
  return m.search.addDates;
}

function loadRecent(): DestinationSuggestion[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as DestinationSuggestion[]) : [];
  } catch {
    return [];
  }
}

function pushRecent(city: string, country = 'Iran') {
  const dest: DestinationSuggestion = {
    city,
    country,
    listing_count: 0,
    booking_count: 0,
    label: city,
  };
  const next = [dest, ...loadRecent().filter((d) => d.city !== city)].slice(0, 5);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

function initialFromProps(initial?: Props['initial']) {
  if (!initial) return criteriaFromSearchParams(new URLSearchParams());
  const p = new URLSearchParams();
  if (initial.location) p.set('location', initial.location);
  else if (initial.city) p.set('city', initial.city);
  if (initial.checkin) p.set('checkin', initial.checkin);
  else if (initial.check_in) p.set('check_in', initial.check_in);
  if (initial.checkout) p.set('checkout', initial.checkout);
  else if (initial.check_out) p.set('check_out', initial.check_out);
  if (initial.guests) p.set('guests', initial.guests);
  if (initial.adults) p.set('adults', initial.adults);
  if (initial.children) p.set('children', initial.children);
  if (initial.infants) p.set('infants', initial.infants);
  if (initial.pets) p.set('pets', initial.pets);
  if (initial.flexibility) p.set('flexibility', initial.flexibility);
  if (initial.flex_trip) p.set('flex_trip', initial.flex_trip);
  if (initial.offering_type) p.set('offering_type', initial.offering_type);
  return criteriaFromSearchParams(p);
}

function collapsedWhereLabel(
  location: string,
  offeringType: string | undefined,
  m: ReturnType<typeof getMessages>,
) {
  if (offeringType === 'experience') {
    return location
      ? t(m.search.collapsedExperienceIn, { city: location })
      : m.search.collapsedExperience;
  }
  if (offeringType === 'service') {
    return location ? t(m.search.collapsedServiceIn, { city: location }) : m.search.collapsedService;
  }
  return location ? t(m.search.collapsedHomesIn, { city: location }) : m.search.collapsedHomes;
}

export type { GuestCounts } from './GuestCountsPicker';

/** Airbnb-style pill search — single morphing bar (expanded ↔ collapsed). */
export function SearchBar({
  initial,
  compact,
  stuck,
  large,
  syncUrl,
  pageScrolled = false,
  layoutId,
  scrollLinkedMorph = false,
  scrollScale,
  scrollMaxWidth,
}: Props) {
  const { m } = useI18n();
  const nav = useNavigate();
  const [urlParams, setUrlParams] = useSearchParams();
  const barRef = useRef<HTMLFormElement>(null);

  const seed = useMemo(() => initialFromProps(initial), [initial]);
  const [location, setLocation] = useState(seed.location);
  const [checkIn, setCheckIn] = useState(seed.checkIn);
  const [checkOut, setCheckOut] = useState(seed.checkOut);
  const [flexibility, setFlexibility] = useState<FlexibilityDays>(seed.flexibility);
  const [flexTrip, setFlexTrip] = useState<FlexTrip>(seed.flexTrip);
  const [counts, setCounts] = useState<GuestCounts>(guestCountsFromCriteria(seed));
  const [active, setActive] = useState<Segment | null>(null);
  const [submitted, setSubmitted] = useState(Boolean(syncUrl));
  const [userExpanded, setUserExpanded] = useState(false);

  const [destinations, setDestinations] = useState<{
    popular: DestinationSuggestion[];
    browse: DestinationSuggestion[];
  }>({ popular: [], browse: [] });
  const [geocodeResults, setGeocodeResults] = useState<GeocodingResult[]>([]);
  const [geocodeLoading, setGeocodeLoading] = useState(false);
  const [recent, setRecent] = useState<DestinationSuggestion[]>(loadRecent);
  const [nearbyLabel, setNearbyLabel] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const proximityRef = useRef<{ lng: number; lat: number } | null>(null);

  const offeringType = seed.offeringType ?? criteriaFromSearchParams(urlParams).offeringType;

  useEffect(() => {
    if (!syncUrl) return;
    const c = criteriaFromSearchParams(urlParams);
    setLocation(c.location);
    setCheckIn(c.checkIn);
    setCheckOut(c.checkOut);
    setFlexibility(c.flexibility);
    setFlexTrip(c.flexTrip);
    setCounts(guestCountsFromCriteria(c));
    setSubmitted(true);
  }, [syncUrl, urlParams.toString()]);

  useEffect(() => {
    if (!compact) return;
    if (!pageScrolled && syncUrl) setUserExpanded(true);
    if (pageScrolled) setUserExpanded(false);
  }, [pageScrolled, syncUrl, compact]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setActive(null);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (active !== 'where') return;
    if (location.trim().length >= 2) {
      setGeocodeLoading(true);
      const cancel = geocodePlacesDebounced(
        location,
        (results) => {
          setGeocodeResults(results);
          setGeocodeLoading(false);
        },
        { proximity: proximityRef.current ?? undefined },
      );
      return cancel;
    }
    setGeocodeResults([]);
    setGeocodeLoading(false);
    const tmr = window.setTimeout(() => {
      staysApi
        .destinations('')
        .then((r) => setDestinations(r.data))
        .catch(() => setDestinations({ popular: [], browse: [] }));
    }, 0);
    return () => window.clearTimeout(tmr);
  }, [active, location]);

  const requestNearby = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        proximityRef.current = { lng: pos.coords.longitude, lat: pos.coords.latitude };
        const city = await reverseGeocodeCity(pos.coords.latitude, pos.coords.longitude);
        setNearbyLabel(city);
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    if (active === 'where' && !proximityRef.current) requestNearby();
  }, [active, requestNearby]);

  const pickLocation = (city: string, country?: string) => {
    setLocation(city);
    pushRecent(city, country);
    setRecent(loadRecent());
    setGeocodeResults([]);
    writeCriteria({ location: city });
    setActive('when');
  };

  const writeCriteria = useCallback(
    (patch: Partial<{
      location: string;
      checkIn: string;
      checkOut: string;
      flexibility: FlexibilityDays;
      flexTrip: FlexTrip;
      counts: GuestCounts;
    }>) => {
      const next = {
        location: patch.location ?? location,
        checkIn: patch.checkIn ?? checkIn,
        checkOut: patch.checkOut ?? checkOut,
        adults: patch.counts?.adults ?? counts.adults,
        children: patch.counts?.children ?? counts.children,
        infants: patch.counts?.infants ?? counts.infants,
        pets: patch.counts?.pets ?? counts.pets,
        flexibility: patch.flexibility ?? flexibility,
        flexTrip: patch.flexTrip ?? flexTrip,
        offeringType,
      };
      if (syncUrl) {
        const q = searchParamsFromCriteria(next, urlParams);
        setUrlParams(q, { replace: true });
      }
    },
    [
      location,
      checkIn,
      checkOut,
      counts,
      flexibility,
      flexTrip,
      offeringType,
      syncUrl,
      urlParams,
      setUrlParams,
    ],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const criteria = {
      location,
      checkIn,
      checkOut,
      adults: counts.adults,
      children: counts.children,
      infants: counts.infants,
      pets: counts.pets,
      flexibility,
      flexTrip,
      offeringType,
    };
    setActive(null);
    setSubmitted(true);
    setUserExpanded(false);
    const q = searchParamsFromCriteria(criteria, syncUrl ? urlParams : undefined);
    // Explicit search should show the map (offering tabs use map=0 for list-only).
    q.delete('map');
    nav(`/search?${q.toString()}`);
  };

  const segmentExpanded = active != null;
  const focusClass = segmentExpanded ? `search-bar--focus-${active}` : '';
  const hasDates = Boolean(checkIn || checkOut);
  const pillSummary =
    compact && !userExpanded && ((syncUrl && submitted) || pageScrolled);
  const homePillSummary = scrollLinkedMorph && pillSummary;
  /** Collapsed chrome for header/search — home scroll keeps default bar sizing. */
  const collapsed = pillSummary && !scrollLinkedMorph;
  const pillSummaryMode = pillSummary;
  const picking = pillSummaryMode && segmentExpanded;
  const queryLen = location.trim().length;
  const showAutocomplete = queryLen >= 2;
  const dualMonth = large || !compact;

  const expandBar = () => {
    setUserExpanded(true);
    setActive(null);
  };

  const openSegment = (seg: Segment) => {
    if (pillSummaryMode) setActive(seg);
    else setActive(seg);
  };

  const pickDestination = (d: DestinationSuggestion) => {
    pickLocation(d.city, d.country);
  };

  const morphTransition = SEARCH_BAR_MORPH_TRANSITION;
  const maxWidth = pillSummary && !scrollLinkedMorph ? 380 : large ? 1080 : compact ? 680 : 850;
  const scrollLinked = scrollLinkedMorph && scrollScale != null && scrollMaxWidth != null;

  const whereDisplay = homePillSummary
    ? m.search.collapsedHomes
    : collapsedWhereLabel(location, offeringType, m);
  const whenDisplay = homePillSummary ? m.search.collapsedPillDate : formatDateRange(checkIn, checkOut);
  const whoDisplay = homePillSummary
    ? m.search.collapsedPillGuests
    : formatWhoLabel(counts) || m.search.addGuests;

  const formClassName = [
    'search-bar',
    'zw-search',
    compact ? 'search-bar--compact' : '',
    stuck && !scrollLinked ? 'search-bar--stuck' : '',
    large ? 'search-bar--large' : '',
    scrollLinked ? 'search-bar--scroll-linked' : '',
    segmentExpanded ? 'search-bar--expanded' : 'search-bar--idle',
    collapsed ? 'search-bar--collapsed' : '',
    homePillSummary ? 'search-bar--pill-summary' : '',
    picking ? 'search-bar--collapsed-picking' : '',
    focusClass,
  ]
    .filter(Boolean)
    .join(' ');

  const form = (
    <motion.form
      ref={barRef}
      onSubmit={submit}
      layout={!scrollLinked}
      layoutId={scrollLinked ? undefined : layoutId}
      style={scrollLinked ? { width: '100%', maxWidth: '100%' } : undefined}
      animate={
        scrollLinked
          ? { opacity: 1 }
          : {
              scale: pillSummary && !scrollLinkedMorph ? 0.96 : 1,
              opacity: 1,
              maxWidth,
            }
      }
      transition={
        scrollLinked
          ? { opacity: { duration: 0 } }
          : morphTransition
      }
      onClick={(e) => {
        if (pillSummaryMode && e.target === e.currentTarget) expandBar();
      }}
      className={formClassName}
    >
      <div className="search-bar__segments">
        <div
          className={`search-bar__wrap search-bar__wrap--where${active === 'where' ? ' is-active' : ''}`}
          data-segment="where"
        >
          <button
            type="button"
            className={`search-bar__segment search-bar__segment--where${active === 'where' ? ' is-active' : ''}`}
            onClick={() => openSegment('where')}
          >
            {!pillSummaryMode && <span className="search-bar__label">{m.search.where}</span>}
            {pillSummaryMode ? (
              <span className="search-bar__collapsed-value">{whereDisplay}</span>
            ) : active === 'where' ? (
              <input
                className="search-bar__input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={m.search.anywhere}
                autoFocus
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className={`search-bar__value${!location ? ' is-placeholder' : ''}`}>
                {location || m.search.anywhere}
              </span>
            )}
          </button>
          {active === 'where' && (
            <div className="search-bar__popover search-bar__popover--where">
              {showAutocomplete ? (
                <section className="dest-suggest">
                  <h3 className="dest-suggest__title">{m.search.matching}</h3>
                  {geocodeLoading && <p className="dest-suggest__loading muted">{m.search.searching}</p>}
                  <ul className="dest-suggest__list">
                    {geocodeResults.map((r) => (
                      <li key={r.id}>
                        <button
                          type="button"
                          className="dest-suggest__item dest-suggest__item--geo"
                          onClick={() => pickLocation(r.city, r.subtext)}
                        >
                          <span className="dest-suggest__icon" aria-hidden>
                            <IconMapPin size={18} />
                          </span>
                          <span className="dest-suggest__text">
                            <span className="dest-suggest__name">{r.name}</span>
                            <span className="dest-suggest__sub muted">{r.subtext}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : (
                <>
                  <section className="dest-suggest">
                    <h3 className="dest-suggest__title">{m.search.suggestedDestinations}</h3>
                    <ul className="dest-suggest__list">
                      <li>
                        <button
                          type="button"
                          className="dest-suggest__item dest-suggest__item--geo"
                          onClick={() => {
                            if (nearbyLabel) pickLocation(nearbyLabel);
                            else requestNearby();
                          }}
                        >
                          <span className="dest-suggest__icon" aria-hidden>
                            <IconCompass size={18} />
                          </span>
                          <span className="dest-suggest__text">
                            <span className="dest-suggest__name">{m.search.nearby}</span>
                            <span className="dest-suggest__sub muted">
                              {locating ? m.search.locating : nearbyLabel ?? m.search.matching}
                            </span>
                          </span>
                        </button>
                      </li>
                      {destinations.popular.map((d) => (
                        <li key={`${d.city}-${d.country}`}>
                          <button
                            type="button"
                            className="dest-suggest__item dest-suggest__item--geo"
                            onClick={() => pickDestination(d)}
                          >
                            <span className="dest-suggest__icon" aria-hidden>
                              <IconMapPin size={18} />
                            </span>
                            <span className="dest-suggest__text">
                              <span className="dest-suggest__name">{d.city}</span>
                              <span className="dest-suggest__sub muted">{d.country}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                  {recent.length > 0 && (
                    <section className="dest-suggest">
                      <h3 className="dest-suggest__title">{m.search.recent}</h3>
                      <ul className="dest-suggest__list">
                        {recent.map((d) => (
                          <li key={`recent-${d.city}`}>
                            <button type="button" className="dest-suggest__item" onClick={() => pickDestination(d)}>
                              <span>{d.label}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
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
            onClick={() => openSegment('when')}
          >
            {!pillSummaryMode && <span className="search-bar__label">{m.search.when}</span>}
            <span
              className={
                pillSummaryMode
                  ? 'search-bar__collapsed-value'
                  : `search-bar__value${!hasDates ? ' is-placeholder' : ''}`
              }
            >
              {whenDisplay}
            </span>
          </button>
          {active === 'when' && (
            <div className="search-bar__popover search-bar__popover--calendar">
              <SearchDatePanel
                checkIn={checkIn}
                checkOut={checkOut}
                flexibility={flexibility}
                flexTrip={flexTrip}
                dualMonth={dualMonth}
                onChange={({ checkIn: ci, checkOut: co, flexibility: flex, flexTrip: trip }) => {
                  if (ci !== undefined) setCheckIn(ci);
                  if (co !== undefined) setCheckOut(co);
                  if (flex !== undefined) setFlexibility(flex);
                  if (trip !== undefined) setFlexTrip(trip);
                  writeCriteria({
                    checkIn: ci ?? checkIn,
                    checkOut: co ?? checkOut,
                    flexibility: flex ?? flexibility,
                    flexTrip: trip ?? flexTrip,
                  });
                }}
                onComplete={() => setActive('who')}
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
            onClick={() => openSegment('who')}
          >
            {!pillSummaryMode && <span className="search-bar__label">{m.search.who}</span>}
            <span className={pillSummaryMode ? 'search-bar__collapsed-value' : 'search-bar__value'}>
              {whoDisplay}
            </span>
          </button>
          {active === 'who' && (
            <div className="search-bar__popover search-bar__popover--who">
              <GuestCountsPanel
                counts={counts}
                onChange={(next) => {
                  setCounts(next);
                  writeCriteria({ counts: next });
                }}
              />
            </div>
          )}
        </div>
      </div>

      <button
        type="submit"
        className={`search-bar__btn btn btn-primary${segmentExpanded && !pillSummaryMode ? ' search-bar__btn--expanded' : ''}`}
        aria-label={m.search.search}
        onClick={(e) => e.stopPropagation()}
      >
        <IconSearch size={18} />
        {segmentExpanded && !pillSummaryMode && <span className="search-bar__btn-label">{m.search.search}</span>}
      </button>
    </motion.form>
  );

  if (scrollLinked) {
    return (
      <motion.div
        className="search-bar-scale-wrap"
        style={{ scale: scrollScale, maxWidth: scrollMaxWidth, opacity: 1 }}
      >
        {form}
      </motion.div>
    );
  }

  return form;
}
