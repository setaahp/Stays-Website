import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SEARCH_BAR_MORPH_TRANSITION } from '../components/SearchBar';
import { ListingPhoto } from '../components/ListingPhoto';
import { staysApi, type Booking, type Listing, type StayQuote } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { useI18n } from '../i18n/LocaleContext';
import {
  formatWhoLabel,
  GuestCountsPanel,
  totalPayingGuests,
  type GuestCounts,
} from '../components/GuestCountsPicker';
import { AvailabilityCalendar, dualMonthBounds } from '../components/AvailabilityCalendar';
import {
  availabilityModelFromApi,
  emptyAvailabilityModel,
  selectDateRange,
  type AvailabilityModel,
} from '../bookingCalendar';
import { localizeStaySelectionError } from '../utils/localizeStaySelectionError';
import { assertNotSelfBook } from '../utils/assertNotSelfBook';
import { isStayInstantBookable, listingInstantNightMarkers } from '../utils/instantBook';
import { ensureGalleryPhotos } from '../utils/ensureGalleryPhotos';
import { formatJalaliShort } from '../utils/jalaali';
import { readBookingSource } from '../utils/bookingSource';
import { isContactVerified } from '../components/VerificationBadges';
import { isGuestFavorite } from '../utils/listingDetail';

type SavedCard = { id: string; brand: string; last4: string; exp: string };
type PayMode = 'saved' | 'new';
type PayTiming = 'full_now' | 'authorize';
type StepId = 'payWhen' | 'payment' | 'message' | 'review';

const SAVED_CARDS_KEY = 'sabat_demo_payment_methods';
const STEP_ORDER: StepId[] = ['payWhen', 'payment', 'message', 'review'];

function loadSavedCards(): SavedCard[] {
  try {
    const raw = localStorage.getItem(SAVED_CARDS_KEY);
    if (!raw) {
      const seed: SavedCard[] = [{ id: 'demo-visa', brand: 'Visa', last4: '4242', exp: '12/28' }];
      localStorage.setItem(SAVED_CARDS_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as SavedCard[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCards(cards: SavedCard[]) {
  localStorage.setItem(SAVED_CARDS_KEY, JSON.stringify(cards));
}

function formatCardInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

function formatExp(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function formatDate(iso: string, locale: string) {
  if (!iso) return '';
  if (locale === 'fa') return formatJalaliShort(iso);
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function policyNeedsAgreement(policy: string | undefined) {
  return policy === 'strict' || policy === 'moderate';
}

const CHECKOUT_STEP_MORPH = SEARCH_BAR_MORPH_TRANSITION;

function CheckoutStep({
  index,
  title,
  summary,
  active,
  completed,
  locked,
  changeLabel,
  onOpen,
  children,
}: {
  index: number;
  title: string;
  summary?: string | null;
  active: boolean;
  completed: boolean;
  locked?: boolean;
  changeLabel: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const stepTransition = reduceMotion ? { duration: 0 } : CHECKOUT_STEP_MORPH;
  const doneCollapsed = completed && !active;

  return (
    <section
      className={[
        'zw-checkout-step',
        active ? 'is-active' : '',
        doneCollapsed ? 'is-done' : '',
        !active && !completed ? 'is-upcoming' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-labelledby={`checkout-step-${index}`}
    >
      <header className="zw-checkout-step__head">
        <button
          type="button"
          className="zw-checkout-step__toggle"
          onClick={onOpen}
          aria-expanded={active}
          disabled={Boolean(locked)}
        >
          <span className={`zw-checkout-step__num${completed ? ' is-done' : ''}`} aria-hidden>
            {completed ? '✓' : index}
          </span>
          <span className="zw-checkout-step__titles">
            <h2 id={`checkout-step-${index}`}>{title}</h2>
            <AnimatePresence initial={false}>
              {doneCollapsed && summary ? (
                <motion.p
                  key="summary"
                  className="zw-checkout-step__summary muted"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={stepTransition}
                >
                  {summary}
                </motion.p>
              ) : null}
            </AnimatePresence>
          </span>
        </button>
        {doneCollapsed ? (
          <button type="button" className="zw-checkout-edit" onClick={onOpen}>
            {changeLabel}
          </button>
        ) : null}
      </header>
      <AnimatePresence initial={false}>
        {active ? (
          <motion.div
            key="body"
            className="zw-checkout-step__collapse"
            initial={{ opacity: 0, height: 0, scale: 0.98 }}
            animate={{ opacity: 1, height: 'auto', scale: 1 }}
            exit={{ opacity: 0, height: 0, scale: 0.98 }}
            transition={stepTransition}
          >
            <div className="zw-checkout-step__body">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

export function CheckoutPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { user, refresh } = useAuth();
  const { m, t, locale } = useI18n();
  const { formatPrice } = useCurrency();

  const listingId = Number(params.get('listingId') || params.get('listing_id') || 0);
  const [checkIn, setCheckIn] = useState(params.get('checkIn') || params.get('check_in') || '');
  const [checkOut, setCheckOut] = useState(params.get('checkOut') || params.get('check_out') || '');
  const [guestCounts, setGuestCounts] = useState<GuestCounts>({
    adults: Math.max(1, Number(params.get('adults') || 1)),
    children: Math.max(0, Number(params.get('children') || 0)),
    infants: Math.max(0, Number(params.get('infants') || 0)),
    pets: Math.max(0, Number(params.get('pets') || 0)),
  });

  const [listing, setListing] = useState<Listing | null>(null);
  const [quote, setQuote] = useState<StayQuote | null>(null);
  const [availModel, setAvailModel] = useState<AvailabilityModel>(emptyAvailabilityModel());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth() + 1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editDates, setEditDates] = useState(false);
  const [editGuests, setEditGuests] = useState(false);
  const datesRef = useRef<HTMLDivElement>(null);
  const guestsRef = useRef<HTMLDivElement>(null);

  const [savedCards, setSavedCards] = useState<SavedCard[]>(() => loadSavedCards());
  const [payMode, setPayMode] = useState<PayMode>(savedCards.length ? 'saved' : 'new');
  const [selectedCardId, setSelectedCardId] = useState(savedCards[0]?.id ?? '');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExp, setCardExp] = useState('12/28');
  const [cardCvc, setCardCvc] = useState('123');
  const [cardName, setCardName] = useState('');
  const [saveNewCard, setSaveNewCard] = useState(true);
  const [payTiming, setPayTiming] = useState<PayTiming>('full_now');

  const [phone, setPhone] = useState('');
  const [phoneConfirmed, setPhoneConfirmed] = useState(false);
  const [idVerified, setIdVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [message, setMessage] = useState('');
  const [policyAgreed, setPolicyAgreed] = useState(false);

  const [activeStep, setActiveStep] = useState<StepId>('payWhen');
  const [completed, setCompleted] = useState<Partial<Record<StepId, boolean>>>({});
  const reduceMotion = useReducedMotion();
  const stepTransition = reduceMotion ? { duration: 0 } : CHECKOUT_STEP_MORPH;

  const [confirmed, setConfirmed] = useState<{
    booking: Booking;
    instant: boolean;
  } | null>(null);

  const guests = totalPayingGuests(guestCounts);
  const lockIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!user) {
      nav('/login', { replace: true, state: { from: `/checkout?${params.toString()}` } });
    }
  }, [user, nav, params]);

  useEffect(() => {
    if (!listingId || !checkIn || !checkOut) {
      setLoading(false);
      setError(m.checkout.missingTrip);
      return;
    }
    let cancelled = false;
    setLoading(true);
    staysApi
      .getListing(listingId)
      .then((r) => {
        if (cancelled) return;
        setListing(r.data);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : m.checkout.loadError);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [listingId, m.checkout.loadError, m.checkout.missingTrip]);

  useEffect(() => {
    if (!user) return;
    setPhone(user.phone || '');
    setPhoneConfirmed(Boolean(user.phone_verified));
    setIdVerified(Boolean(user.identity_verified));
  }, [user]);

  useEffect(() => {
    if (!listingId || !checkIn || !checkOut) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      staysApi
        .quoteStay(listingId, { check_in: checkIn, check_out: checkOut, guests })
        .then((r) => {
          if (!cancelled) setQuote(r.data);
        })
        .catch(() => {
          if (!cancelled) setQuote(null);
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [listingId, checkIn, checkOut, guests]);

  useEffect(() => {
    if (!listingId || !editDates) return;
    const { from, to } = dualMonthBounds(calYear, calMonth);
    staysApi
      .getAvailability(listingId, from, to)
      .then((r) => setAvailModel(availabilityModelFromApi(r.data)))
      .catch(() => setAvailModel(emptyAvailabilityModel()));
  }, [listingId, calYear, calMonth, editDates]);

  useEffect(() => {
    if (!listing || !checkIn || !checkOut || !user) return;
    if (listing.host_id === user.id) return;
    let cancelled = false;
    staysApi
      .createSoftLock({ listing_id: listing.id, check_in: checkIn, check_out: checkOut })
      .then((r) => {
        if (!cancelled) lockIdRef.current = r.data.id;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      const id = lockIdRef.current;
      lockIdRef.current = null;
      if (id) void staysApi.releaseSoftLock(id).catch(() => {});
    };
  }, [listing?.id, listing?.host_id, checkIn, checkOut, user?.id]);

  useEffect(() => {
    if (!editDates && !editGuests) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (editDates && datesRef.current && !datesRef.current.contains(target)) setEditDates(false);
      if (editGuests && guestsRef.current && !guestsRef.current.contains(target)) setEditGuests(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [editDates, editGuests]);

  const isGuestBooker = Boolean(user && listing && user.id !== listing.host_id);
  const selfBookBlock =
    user && listing
      ? assertNotSelfBook(listing.host_id, user.id, m.checkout.cannotBookOwnListing)
      : null;

  const hostName =
    listing?.host_profile?.full_name || listing?.host_name || m.checkout.hostFallback;
  const instant = listing ? isStayInstantBookable(checkIn, checkOut, listing, true) : true;
  const messageRequired = isGuestBooker && !instant;
  const needsPolicyAgree = policyNeedsAgreement(listing?.cancellation_policy);
  const needsId = !idVerified;
  const needsPhone = !phoneConfirmed;
  const photo = ensureGalleryPhotos(listing?.photos ?? [])[0];
  const guestFavorite = isGuestFavorite(listing);

  useEffect(() => {
    setPayTiming(instant ? 'full_now' : 'authorize');
  }, [instant]);

  const onSelectDate = (date: string) => {
    const next = selectDateRange(date, { checkIn, checkOut }, availModel);
    if (next.error || next.errorCode) {
      setError(localizeStaySelectionError(next, m, t));
      return;
    }
    setError(null);
    setCheckIn(next.checkIn);
    setCheckOut(next.checkOut);
    if (next.completed) setEditDates(false);
  };

  const verifyPhone = async () => {
    if (!phone.trim()) {
      setError(m.checkout.phoneRequired);
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      await staysApi.verifyAccount({ phone: true, channel: 'phone' });
      setPhoneConfirmed(true);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : m.checkout.verifyFailed);
    } finally {
      setVerifying(false);
    }
  };

  const verifyId = async () => {
    setVerifying(true);
    setError(null);
    try {
      await staysApi.verifyAccount({ identity: true, channel: 'identity' });
      setIdVerified(true);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : m.checkout.verifyFailed);
    } finally {
      setVerifying(false);
    }
  };

  const validatePayment = (): boolean => {
    if (payMode === 'saved') {
      if (!selectedCardId) {
        setError(m.checkout.pickPayment);
        return false;
      }
      return true;
    }
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 16 || cardExp.length < 4 || cardCvc.length < 3) {
      setError(m.checkout.cardInvalid);
      return false;
    }
    return true;
  };

  const markDoneAndAdvance = (step: StepId) => {
    setCompleted((prev) => ({ ...prev, [step]: true }));
    const idx = STEP_ORDER.indexOf(step);
    const next = STEP_ORDER[idx + 1];
    if (next) setActiveStep(next);
  };

  const continueFromPayWhen = () => {
    setError(null);
    markDoneAndAdvance('payWhen');
  };

  const continueFromPayment = () => {
    setError(null);
    if (!validatePayment()) return;
    setCompleted((prev) => ({ ...prev, payment: true }));
    setActiveStep(isGuestBooker ? 'message' : 'review');
  };

  const continueFromMessage = () => {
    setError(null);
    if (messageRequired && !message.trim()) {
      setError(m.checkout.messageRequired);
      return;
    }
    markDoneAndAdvance('message');
  };

  const onConfirm = async () => {
    if (!user || !listing || !checkIn || !checkOut) return;
    setError(null);

    const selfBookOk = assertNotSelfBook(listing.host_id, user.id, m.checkout.cannotBookOwnListing);
    if (!selfBookOk.ok) {
      setError(selfBookOk.error);
      return;
    }

    if (!validatePayment()) {
      setActiveStep('payment');
      return;
    }
    if (needsPhone) {
      setError(m.checkout.phoneConfirmFirst);
      setActiveStep('review');
      return;
    }
    if (listing.require_verified_guest && !isContactVerified({ ...user, phone_verified: phoneConfirmed })) {
      setError(m.detail.verifiedGuestRequired);
      setActiveStep('review');
      return;
    }
    if (messageRequired && !message.trim()) {
      setError(m.checkout.messageRequired);
      setActiveStep('message');
      return;
    }
    if (needsPolicyAgree && !policyAgreed) {
      setError(m.checkout.agreeRequired);
      setActiveStep('review');
      return;
    }

    setSubmitting(true);
    try {
      if (payMode === 'new' && saveNewCard) {
        const digits = cardNumber.replace(/\D/g, '');
        const next: SavedCard = {
          id: `card-${Date.now()}`,
          brand: digits.startsWith('4') ? 'Visa' : 'Card',
          last4: digits.slice(-4),
          exp: cardExp,
        };
        const cards = [...savedCards.filter((c) => c.last4 !== next.last4), next];
        saveCards(cards);
        setSavedCards(cards);
      }

      const res = await staysApi.checkoutStay({
        listing_id: listing.id,
        check_in: checkIn,
        check_out: checkOut,
        guests,
        message_to_host: isGuestBooker ? message.trim() || undefined : undefined,
        expected_total: quote?.total,
        booking_source: readBookingSource(),
      });

      lockIdRef.current = null;
      const instantDone =
        Boolean(res.meta?.instant_book) ||
        res.data.status === 'confirmed' ||
        res.meta?.payment_authorization === 'captured';

      setConfirmed({ booking: res.data, instant: instantDone });
    } catch (e) {
      setError(e instanceof Error ? e.message : m.checkout.submitFailed);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="container page zw-checkout zw-checkout--done">
        <div className="zw-checkout-confirm" role="status">
          <div className="zw-checkout-confirm__check" aria-hidden>
            <svg viewBox="0 0 52 52" width="72" height="72">
              <circle className="zw-checkout-confirm__ring" cx="26" cy="26" r="24" fill="none" />
              <path
                className="zw-checkout-confirm__tick"
                fill="none"
                d="M14.5 27.5l7.5 7.5 15-16"
              />
            </svg>
          </div>
          <h1>
            {confirmed.instant ? m.checkout.confirmedTitle : m.checkout.requestSentTitle}
          </h1>
          <p className="muted">
            {confirmed.instant ? m.checkout.confirmedBody : m.checkout.requestSentBody}
          </p>
          <div className="zw-checkout-confirm__card">
            {photo && <ListingPhoto src={photo} alt="" />}
            <div>
              <strong>{listing?.title}</strong>
              <p>
                {formatDate(confirmed.booking.check_in, locale)} –{' '}
                {formatDate(confirmed.booking.check_out, locale)}
              </p>
              <p>{t(m.trips.guestsCount, { count: String(confirmed.booking.guests) })}</p>
              <p className="zw-checkout-confirm__total">{formatPrice(confirmed.booking.total_price)}</p>
            </div>
          </div>
          <Link className="btn btn-primary btn-block" to={`/trips/${confirmed.booking.id}`}>
            {m.checkout.viewTrip}
          </Link>
          <Link className="btn btn-ghost btn-block" to="/trips">
            {m.checkout.allTrips}
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container page zw-checkout">
        <p className="muted">{m.checkout.loading}</p>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="container page zw-checkout">
        <p className="error">{error || m.checkout.loadError}</p>
        <Link to="/">{m.checkout.backHome}</Link>
      </div>
    );
  }

  if (selfBookBlock && !selfBookBlock.ok) {
    return (
      <div className="container page zw-checkout">
        <p className="error">{selfBookBlock.error}</p>
        <Link to={`/listing/${listing.id}`}>{m.checkout.backHome}</Link>
      </div>
    );
  }

  const policyLabel =
    listing.cancellation_policy === 'flexible'
      ? m.detail.policyNames.flexible
      : listing.cancellation_policy === 'strict'
        ? m.detail.policyNames.strict
        : m.detail.policyNames.moderate;
  /** Single applicable outcome for these dates — not the full multi-tier policy list. */
  const applicableCancelOutcome = (() => {
    if (quote?.free_cancellation_before) {
      return t(m.detail.tripPolicyFreeUntil, {
        date: formatDate(quote.free_cancellation_before, locale),
      });
    }
    if (quote?.cancel_tier_now === 'full') return m.checkout.cancelOutcomeFullNow;
    if (quote?.cancel_tier_now === 'partial') return m.detail.tripPolicyPartial;
    if (quote?.cancel_tier_now === 'none') return m.detail.tripPolicyNone;
    return null;
  })();

  const pageTitle = instant ? m.checkout.title : m.checkout.requestTitle;
  const ctaLabel = submitting
    ? m.checkout.submitting
    : instant
      ? m.checkout.confirmPay
      : m.checkout.requestBook;

  const selectedCard = savedCards.find((c) => c.id === selectedCardId);
  const payWhenSummary =
    payTiming === 'authorize' ? m.checkout.payWhenAuthorizeSummary : m.checkout.payWhenNowSummary;
  const paymentSummary =
    payMode === 'saved' && selectedCard
      ? `${selectedCard.brand} ···· ${selectedCard.last4}`
      : m.checkout.addPayment;
  const messageSummary = message.trim()
    ? message.trim().slice(0, 80) + (message.trim().length > 80 ? '…' : '')
    : messageRequired
      ? null
      : m.checkout.optional;

  const editLabel = m.checkout.change;

  const canOpenStep = (step: StepId) => {
    if (step === activeStep || completed[step]) return true;
    const idx = STEP_ORDER.indexOf(step);
    for (let i = 0; i < idx; i++) {
      const prev = STEP_ORDER[i];
      if (prev && !completed[prev]) return false;
    }
    return true;
  };

  const openStep = (step: StepId) => {
    if (!canOpenStep(step)) return;
    setActiveStep(step);
  };

  return (
    <div className="container page zw-checkout">
      <h1 className="zw-checkout__title">{pageTitle}</h1>

      <div className="zw-checkout__layout">
        <div className="zw-checkout__main">
          <CheckoutStep
            index={1}
            title={m.checkout.stepPayWhen}
            summary={payWhenSummary}
            active={activeStep === 'payWhen'}
            completed={Boolean(completed.payWhen)}
            locked={!canOpenStep('payWhen')}
            changeLabel={editLabel}
            onOpen={() => openStep('payWhen')}
          >
            <div className="zw-checkout-pay-list">
              <label className="zw-checkout-pay-option">
                <input
                  type="radio"
                  name="pay-timing"
                  checked={payTiming === 'full_now'}
                  disabled={!instant}
                  onChange={() => setPayTiming('full_now')}
                />
                <span>
                  <strong>{m.checkout.payWhenNow}</strong>
                  <span className="muted" style={{ display: 'block' }}>
                    {m.checkout.chargedNote}
                  </span>
                </span>
              </label>
              <label className="zw-checkout-pay-option">
                <input
                  type="radio"
                  name="pay-timing"
                  checked={payTiming === 'authorize'}
                  disabled={instant}
                  onChange={() => setPayTiming('authorize')}
                />
                <span>
                  <strong>{m.checkout.payWhenAuthorize}</strong>
                  <span className="muted" style={{ display: 'block' }}>
                    {m.checkout.authorizeNote}
                  </span>
                </span>
              </label>
            </div>
            <button type="button" className="btn btn-primary" onClick={continueFromPayWhen}>
              {m.checkout.continue}
            </button>
          </CheckoutStep>

          <CheckoutStep
            index={2}
            title={m.checkout.stepPay}
            summary={paymentSummary}
            active={activeStep === 'payment'}
            completed={Boolean(completed.payment)}
            locked={!canOpenStep('payment')}
            changeLabel={editLabel}
            onOpen={() => openStep('payment')}
          >
            <p className="zw-demo-banner">{m.demoPayment.banner}</p>

            {savedCards.length > 0 && (
              <div className="zw-checkout-pay-list">
                {savedCards.map((card) => (
                  <label key={card.id} className="zw-checkout-pay-option">
                    <input
                      type="radio"
                      name="pay-method"
                      checked={payMode === 'saved' && selectedCardId === card.id}
                      onChange={() => {
                        setPayMode('saved');
                        setSelectedCardId(card.id);
                      }}
                    />
                    <span>
                      {card.brand} ···· {card.last4}
                      <span className="muted"> {card.exp}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}

            <button
              type="button"
              className="zw-checkout-add-pay"
              onClick={() => setPayMode((p) => (p === 'new' ? (savedCards.length ? 'saved' : 'new') : 'new'))}
            >
              {payMode === 'new' ? m.checkout.hideCardForm : m.checkout.addPayment}
            </button>

            {payMode === 'new' && (
              <div className="zw-checkout-card-form" aria-label={m.checkout.cardForm}>
                <label>
                  <span>{m.checkout.cardNumber}</span>
                  <input
                    className="input"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                  />
                </label>
                <div className="zw-checkout-card-form__row">
                  <label>
                    <span>{m.checkout.cardExp}</span>
                    <input
                      className="input"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="MM/YY"
                      value={cardExp}
                      onChange={(e) => setCardExp(formatExp(e.target.value))}
                    />
                  </label>
                  <label>
                    <span>{m.checkout.cardCvc}</span>
                    <input
                      className="input"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      value={cardCvc}
                      onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    />
                  </label>
                </div>
                <label>
                  <span>{m.checkout.cardName}</span>
                  <input
                    className="input"
                    autoComplete="cc-name"
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                  />
                </label>
                <label className="zw-checkout-check">
                  <input
                    type="checkbox"
                    checked={saveNewCard}
                    onChange={(e) => setSaveNewCard(e.target.checked)}
                  />
                  <span>{m.checkout.saveCard}</span>
                </label>
              </div>
            )}

            {!instant && <p className="muted zw-checkout-auth-note">{m.checkout.authorizeNote}</p>}

            <button type="button" className="btn btn-primary" onClick={continueFromPayment}>
              {m.checkout.continue}
            </button>
          </CheckoutStep>

          {isGuestBooker && (
            <CheckoutStep
              index={3}
              title={m.checkout.stepMessage}
              summary={messageSummary}
              active={activeStep === 'message'}
              completed={Boolean(completed.message)}
              locked={!canOpenStep('message')}
              changeLabel={editLabel}
              onOpen={() => openStep('message')}
            >
              <p className="muted zw-checkout-message-meta" style={{ marginTop: 0 }}>
                {messageRequired && !message.trim() ? (
                  <span className="zw-checkout-required-tag">{m.checkout.required}</span>
                ) : !messageRequired ? (
                  <span className="zw-checkout-optional-tag">{m.checkout.optional}</span>
                ) : null}
              </p>
              <textarea
                className="input zw-checkout-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t(m.checkout.messagePlaceholder, { hostName })}
                required={messageRequired}
              />
              <button type="button" className="btn btn-primary" onClick={continueFromMessage}>
                {m.checkout.continue}
              </button>
            </CheckoutStep>
          )}

          <CheckoutStep
            index={4}
            title={m.checkout.stepReview}
            active={activeStep === 'review'}
            completed={Boolean(completed.review)}
            locked={!canOpenStep('review')}
            changeLabel={editLabel}
            onOpen={() => openStep('review')}
          >
            {(needsId || needsPhone || listing.require_verified_guest) && (
              <div className="zw-checkout-review-block">
                <h3>{m.checkout.stepRequired}</h3>
                {needsId && (
                  <div className="zw-checkout-required-block">
                    <p>{m.checkout.govtIdPrompt}</p>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={verifying}
                      onClick={() => void verifyId()}
                    >
                      {m.checkout.verifyId}
                    </button>
                  </div>
                )}
                {needsPhone && (
                  <div className="zw-checkout-required-block">
                    <p>{m.checkout.phonePrompt}</p>
                    <label>
                      <span>{m.checkout.phoneLabel}</span>
                      <input
                        className="input"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={verifying}
                      onClick={() => void verifyPhone()}
                    >
                      {m.checkout.confirmPhone}
                    </button>
                  </div>
                )}
                {!needsPhone && <p className="muted">{m.checkout.phoneConfirmed}</p>}
              </div>
            )}

            {needsPolicyAgree && (
              <label className="zw-checkout-check zw-checkout-review-agree">
                <input
                  type="checkbox"
                  checked={policyAgreed}
                  onChange={(e) => setPolicyAgreed(e.target.checked)}
                />
                <span>{t(m.checkout.agreePolicy, { policy: policyLabel })}</span>
              </label>
            )}

            <button
              type="button"
              className="btn btn-primary btn-block btn-reserve zw-checkout-confirm-btn"
              disabled={submitting || !checkIn || !checkOut}
              onClick={() => void onConfirm()}
            >
              {ctaLabel}
            </button>
            <p className="muted zw-checkout-summary__note">
              {instant ? m.checkout.chargedNote : m.checkout.authorizeSidebarNote}
            </p>
          </CheckoutStep>

          {error && <p className="error">{error}</p>}
          <div className="zw-detail__sticky-end" aria-hidden />
        </div>

        <aside className="zw-checkout__sidebar zw-detail__aside">
          <div className="zw-detail__aside-stick">
            <div className="zw-checkout-summary booking-sticky">
            <div className="zw-checkout-summary__listing">
              {photo && <ListingPhoto src={photo} alt="" />}
              <div>
                {guestFavorite && (
                  <span className="zw-checkout-summary__gf">{m.filtersModal.guestFavorite}</span>
                )}
                <strong>{listing.title}</strong>
                <p className="muted">
                  {listing.city}
                  {listing.avg_rating != null && Number(listing.avg_rating) > 0
                    ? ` · ★ ${Number(listing.avg_rating).toFixed(1)}${
                        listing.review_count ? ` (${listing.review_count})` : ''
                      }`
                    : ''}
                </p>
              </div>
            </div>

            <div className="zw-checkout-summary__policy">
              <strong>{m.detail.cancellationPolicy}</strong>
              <p className="zw-checkout-summary__policy-name">{policyLabel}</p>
              {applicableCancelOutcome ? (
                <p className="zw-checkout-summary__policy-outcome">{applicableCancelOutcome}</p>
              ) : (
                <p className="muted">{m.checkout.cancelOutcomeLoading}</p>
              )}
              <Link className="zw-checkout-summary__policy-link" to={`/listing/${listing.id}`}>
                {m.checkout.fullPolicyLink}
              </Link>
            </div>

            <div className="zw-checkout-trip" ref={datesRef}>
              <div className="zw-checkout-trip__row">
                <div>
                  <span className="zw-checkout-trip__label">{m.checkout.dates}</span>
                  <p>
                    {checkIn && checkOut
                      ? `${formatDate(checkIn, locale)} – ${formatDate(checkOut, locale)}`
                      : m.checkout.addDates}
                  </p>
                </div>
                <button type="button" className="zw-checkout-edit" onClick={() => setEditDates((v) => !v)}>
                  {editLabel}
                </button>
              </div>
              <AnimatePresence initial={false}>
                {editDates ? (
                  <motion.div
                    key="dates-picker"
                    className="zw-checkout-inline-picker"
                    initial={{ opacity: 0, height: 0, scale: 0.98 }}
                    animate={{ opacity: 1, height: 'auto', scale: 1 }}
                    exit={{ opacity: 0, height: 0, scale: 0.98 }}
                    transition={stepTransition}
                  >
                    <AvailabilityCalendar
                      year={calYear}
                      month={calMonth}
                      months={1}
                      model={availModel}
                      variant="guest"
                      showLegend={false}
                      selectable
                      compact
                      instantDates={listingInstantNightMarkers(listing)}
                      checkIn={checkIn}
                      checkOut={checkOut}
                      onMonthChange={(y, mo) => {
                        setCalYear(y);
                        setCalMonth(mo);
                      }}
                      onSelectDate={onSelectDate}
                    />
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            <div className="zw-checkout-trip" ref={guestsRef}>
              <div className="zw-checkout-trip__row">
                <div>
                  <span className="zw-checkout-trip__label">{m.checkout.guests}</span>
                  <p>{formatWhoLabel(guestCounts)}</p>
                </div>
                <button type="button" className="zw-checkout-edit" onClick={() => setEditGuests((v) => !v)}>
                  {editLabel}
                </button>
              </div>
              <AnimatePresence initial={false}>
                {editGuests ? (
                  <motion.div
                    key="guests-picker"
                    className="zw-checkout-inline-picker"
                    initial={{ opacity: 0, height: 0, scale: 0.98 }}
                    animate={{ opacity: 1, height: 'auto', scale: 1 }}
                    exit={{ opacity: 0, height: 0, scale: 0.98 }}
                    transition={stepTransition}
                  >
                    <GuestCountsPanel
                      counts={guestCounts}
                      onChange={setGuestCounts}
                      maxGuests={listing.max_guests}
                    />
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {quote && (
              <ul className="zw-checkout-summary__breakdown booking-sticky__breakdown">
                <li>
                  <span>
                    {formatPrice(quote.nightly_avg)} ×{' '}
                    {t(m.detail.nightsCount, { count: String(quote.nights) })}
                  </span>
                  <span>{formatPrice(quote.gross_subtotal)}</span>
                </li>
                {quote.discount_amount > 0 && (
                  <li className="zw-checkout-summary__discount">
                    <span>
                      {m.checkout.discountLabel}
                      {quote.applied_discounts?.length
                        ? ` (${quote.applied_discounts.map((d) => `${d.kind} ${d.pct}%`).join(', ')})`
                        : ''}
                    </span>
                    <span>−{formatPrice(quote.discount_amount)}</span>
                  </li>
                )}
                {quote.cleaning_fee > 0 && (
                  <li>
                    <span>{m.detail.cleaningFee}</span>
                    <span>{formatPrice(quote.cleaning_fee)}</span>
                  </li>
                )}
                <li>
                  <span>{m.detail.serviceFee}</span>
                  <span>{formatPrice(quote.service_fee)}</span>
                </li>
                {quote.occupancy_tax > 0 && (
                  <li>
                    <span>{m.detail.occupancyTax}</span>
                    <span>{formatPrice(quote.occupancy_tax)}</span>
                  </li>
                )}
                <li className="zw-checkout-summary__total">
                  <span>{m.detail.breakdownTotal}</span>
                  <strong>{formatPrice(quote.total)}</strong>
                </li>
              </ul>
            )}
          </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
