import { useEffect, useRef, useState, type FormEvent } from 'react';
import { staysApi, type StayQuote } from '../api/client';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { formatWhoLabel, GuestCountsPanel, totalPayingGuests, type GuestCounts } from './GuestCountsPicker';
import { useI18n } from '../i18n/LocaleContext';
import { useCurrency } from '../context/CurrencyContext';
import { IconChevronRight } from '../design-system/icons';
import {
  calcStayPricing,
  emptyAvailabilityModel,
  selectDateRange,
  type AvailabilityModel,
} from '../bookingCalendar';
import { compareIso } from '../utils/dates';
import { formatJalaliShort } from '../utils/jalaali';
import { DetailModal } from './detail/DetailModal';
import { localizeStaySelectionError } from '../utils/localizeStaySelectionError';

type Props = {
  listingId: number;
  pricePerNight: number;
  cleaningFee: number;
  maxGuests: number;
  avgRating?: number | null;
  reviewCount?: number;
  cancellationPolicy?: string;
  checkIn: string;
  checkOut: string;
  guestCounts: GuestCounts;
  priceOverrides?: Record<string, number>;
  discounts?: Partial<{
    weekly_pct: number;
    monthly_pct: number;
    early_bird_days: number;
    early_bird_pct: number;
    last_minute_days: number;
    last_minute_pct: number;
  }> | null;
  availModel?: AvailabilityModel;
  calYear: number;
  calMonth: number;
  onMonthChange: (year: number, month: number) => void;
  onCheckInChange: (v: string) => void;
  onCheckOutChange: (v: string) => void;
  onGuestCountsChange: (counts: GuestCounts) => void;
  onBook: (e: FormEvent) => void;
  booking: boolean;
  error: string | null;
  onSelectDate?: (date: string) => void;
  onClearDates?: () => void;
};

type FeeKey = 'nights' | 'cleaning' | 'service' | 'tax';

function formatBookingDate(iso: string, locale: string) {
  if (!iso) return '';
  if (locale === 'fa') return formatJalaliShort(iso);
  const [y, m, d] = iso.split('-').map(Number);
  return `${m}/${d}/${y}`;
}

export function BookingWidget({
  listingId,
  pricePerNight,
  cleaningFee,
  maxGuests,
  avgRating,
  reviewCount = 0,
  cancellationPolicy = 'moderate',
  checkIn,
  checkOut,
  guestCounts,
  priceOverrides,
  discounts,
  availModel,
  calYear,
  calMonth,
  onMonthChange,
  onCheckInChange,
  onCheckOutChange,
  onGuestCountsChange,
  onBook,
  booking,
  error,
  onSelectDate: onSelectDateProp,
  onClearDates,
}: Props) {
  const model = availModel ?? emptyAvailabilityModel();
  const { m, t, locale } = useI18n();
  const { formatPrice } = useCurrency();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [guestOpen, setGuestOpen] = useState(false);
  const [pickPhase, setPickPhase] = useState<'check-in' | 'check-out'>('check-in');
  const [serverQuote, setServerQuote] = useState<StayQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('inaccurate');
  const [reportDetails, setReportDetails] = useState('');
  const [feeExplain, setFeeExplain] = useState<FeeKey | null>(null);
  const [breakdownOpen, setBreakdownOpen] = useState(true);
  const pickerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const guestRef = useRef<HTMLDivElement>(null);
  const guests = totalPayingGuests(guestCounts);
  const hasDates = Boolean(checkIn && checkOut);

  const localPricing =
    hasDates
      ? calcStayPricing({
          checkIn,
          checkOut,
          pricePerNight,
          cleaningFee,
          priceOverrides,
          discounts,
        })
      : null;

  useEffect(() => {
    if (!hasDates) {
      setServerQuote(null);
      setQuoteError(null);
      return;
    }
    let cancelled = false;
    setQuoteLoading(true);
    setQuoteError(null);
    const timer = window.setTimeout(() => {
      staysApi
        .quoteStay(listingId, { check_in: checkIn, check_out: checkOut, guests })
        .then((r) => {
          if (!cancelled) {
            setServerQuote(r.data);
            setQuoteError(null);
          }
        })
        .catch((e) => {
          if (!cancelled) {
            setServerQuote(null);
            setQuoteError(e instanceof Error ? e.message : String(e));
          }
        })
        .finally(() => {
          if (!cancelled) setQuoteLoading(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [listingId, checkIn, checkOut, guests, hasDates]);

  const nights = serverQuote?.nights ?? localPricing?.nights ?? 0;
  const subtotal = serverQuote?.subtotal ?? localPricing?.subtotal ?? 0;
  const grossSubtotal = serverQuote?.gross_subtotal ?? localPricing?.grossSubtotal ?? subtotal;
  const cleaning = serverQuote?.cleaning_fee ?? localPricing?.cleaningFee ?? cleaningFee;
  const serviceFee = serverQuote?.service_fee ?? localPricing?.serviceFee ?? 0;
  const occupancyTax = serverQuote?.occupancy_tax ?? localPricing?.occupancyTax ?? 0;
  const total = serverQuote?.total ?? localPricing?.total ?? 0;
  const showPromo = serverQuote?.show_price_promo ?? false;
  const freeCancelBefore = serverQuote?.free_cancellation_before;
  const nightlyDisplay =
    nights > 0 ? Math.round(grossSubtotal / nights) : pricePerNight;
  const validQuote = hasDates && nights > 0 && !quoteError;
  const inlineError = quoteError || error;

  useEffect(() => {
    if (!pickerOpen && !guestOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerOpen(false);
        setGuestOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pickerOpen, guestOpen]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (widgetRef.current?.contains(target)) return;
      setPickerOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [pickerOpen]);

  useEffect(() => {
    if (!guestOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (guestRef.current && !guestRef.current.contains(e.target as Node)) {
        setGuestOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [guestOpen]);

  const openPicker = (phase: 'check-in' | 'check-out') => {
    setGuestOpen(false);
    setPickPhase(phase === 'check-out' && !checkIn ? 'check-in' : phase);
    setPickerOpen(true);
  };

  const openGuests = () => {
    setPickerOpen(false);
    setGuestOpen(true);
  };

  const handleSelectDate = (date: string) => {
    if (onSelectDateProp) {
      onSelectDateProp(date);
      if (checkIn && !checkOut && compareIso(date, checkIn) > 0) {
        setPickerOpen(false);
        setPickPhase('check-in');
      } else if (checkIn && !checkOut) {
        setPickPhase('check-out');
      } else {
        setPickPhase('check-in');
      }
      return;
    }
    const next = selectDateRange(date, { checkIn, checkOut }, model);
    if (next.error || next.errorCode) {
      setQuoteError(localizeStaySelectionError(next, m, t));
      return;
    }
    setQuoteError(null);
    onCheckInChange(next.checkIn);
    onCheckOutChange(next.checkOut);
    if (next.completed) setPickerOpen(false);
    else setPickPhase('check-out');
  };

  const clearDates = () => {
    if (onClearDates) onClearDates();
    else {
      onCheckInChange('');
      onCheckOutChange('');
    }
    setPickPhase('check-in');
    setQuoteError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!checkIn || !checkOut) {
      openPicker('check-in');
      return;
    }
    if (quoteError) return;
    onBook(e);
  };

  const cancelBannerText = () => {
    if (!hasDates || !validQuote) return null;
    const zeroToday = formatPrice(0);
    if (freeCancelBefore) {
      return t(m.detail.payTodayFreeCancel, {
        amount: zeroToday,
        date: formatBookingDate(freeCancelBefore, locale),
      });
    }
    if (cancellationPolicy === 'moderate') {
      const d = new Date(`${checkIn}T12:00:00`);
      d.setDate(d.getDate() - 5);
      return t(m.detail.payTodayPartialCancel, {
        amount: zeroToday,
        date: formatBookingDate(d.toISOString().slice(0, 10), locale),
      });
    }
    return null;
  };

  const feeExplainCopy: Record<FeeKey, { title: string; body: string }> = {
    nights: {
      title: m.detail.feeExplainNightsTitle,
      body: m.detail.feeExplainNightsBody,
    },
    cleaning: {
      title: m.detail.feeExplainCleaningTitle,
      body: m.detail.feeExplainCleaningBody,
    },
    service: {
      title: m.detail.feeExplainServiceTitle,
      body: m.detail.feeExplainServiceBody,
    },
    tax: {
      title: m.detail.feeExplainTaxTitle,
      body: m.detail.feeExplainTaxBody,
    },
  };

  const calendarPanel = (
    <div className="zw-booking-calendar-panel" role="region" aria-label={m.detail.selectCheckIn}>
      <p className="zw-booking-calendar-panel__hint">
        {checkIn && !checkOut ? m.detail.selectCheckOut : m.detail.selectCheckIn}
      </p>
      <AvailabilityCalendar
        year={calYear}
        month={calMonth}
        months={1}
        model={model}
        variant="guest"
        showLegend={false}
        selectable
        compact
        checkIn={checkIn}
        checkOut={checkOut}
        onMonthChange={onMonthChange}
        onSelectDate={handleSelectDate}
      />
      <div className="zw-booking-calendar-panel__foot">
        <button type="button" className="btn btn-ghost btn-sm" onClick={clearDates}>
          {m.detail.clearDates}
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setPickerOpen(false)}>
          {m.detail.closeCalendar}
        </button>
      </div>
    </div>
  );

  return (
    <div className="zw-booking-widget booking-sticky" ref={widgetRef}>
      {showPromo && validQuote && (
        <div className="zw-booking-promo" role="status">
          <span className="zw-booking-promo__icon" aria-hidden>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span>{t(m.detail.priceBelowAvg, { days: '60' })}</span>
        </div>
      )}

      <div className="zw-booking-card-inner">
        <form onSubmit={handleSubmit} className="booking-sticky__form">
          <div className="zw-booking-card__price-row">
            <p className="zw-booking-card__nightly">
              <strong>{formatPrice(nightlyDisplay)}</strong>
              <span className="zw-booking-card__nightly-unit"> {m.detail.perNight}</span>
            </p>
            {avgRating != null && Number(avgRating) > 0 && (
              <a href="#reviews" className="zw-booking-card__rating">
                ★ {Number(avgRating).toFixed(1)}
                {reviewCount > 0 && (
                  <span className="zw-booking-card__rating-count">
                    ({reviewCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en')})
                  </span>
                )}
              </a>
            )}
          </div>

          <div className="zw-booking-fields" ref={pickerRef}>
            <div className={`zw-booking-fields__dates${pickerOpen ? ' is-picker-open' : ''}`}>
              <button
                type="button"
                className={`zw-booking-fields__cell${pickPhase === 'check-in' && pickerOpen ? ' is-active' : ''}`}
                onClick={() => openPicker('check-in')}
              >
                <span className="zw-booking-fields__label">{m.detail.checkIn}</span>
                <span className={`zw-booking-fields__value${checkIn ? '' : ' is-placeholder'}`}>
                  {checkIn ? formatBookingDate(checkIn, locale) : m.detail.addDate}
                </span>
              </button>
              <button
                type="button"
                className={`zw-booking-fields__cell${pickPhase === 'check-out' && pickerOpen ? ' is-active' : ''}`}
                onClick={() => openPicker('check-out')}
              >
                <span className="zw-booking-fields__label">{m.detail.checkOut}</span>
                <span className={`zw-booking-fields__value${checkOut ? '' : ' is-placeholder'}`}>
                  {checkOut ? formatBookingDate(checkOut, locale) : m.detail.addDate}
                </span>
              </button>
            </div>

            {pickerOpen && calendarPanel}

            <div className={`zw-booking-fields__guests${pickerOpen ? ' is-picker-open' : ''}`} ref={guestRef}>
              <button
                type="button"
                className={`zw-booking-fields__guests-btn${guestOpen ? ' is-active' : ''}`}
                onClick={openGuests}
              >
                <span className="zw-booking-fields__guests-main">
                  <span className="zw-booking-fields__label">{m.detail.guestCount}</span>
                  <span className="zw-booking-fields__value">{formatWhoLabel(guestCounts)}</span>
                </span>
                <IconChevronRight size={16} className="zw-booking-fields__chevron" />
              </button>
              {guestOpen && (
                <div className="booking-guests-popover search-bar__popover search-bar__popover--who">
                  <GuestCountsPanel counts={guestCounts} onChange={onGuestCountsChange} maxGuests={maxGuests} />
                </div>
              )}
            </div>
          </div>

          {inlineError && <p className="error zw-booking-inline-error">{inlineError}</p>}

          {hasDates && cancelBannerText() && (
            <p className="zw-booking-info-pill">{cancelBannerText()}</p>
          )}

          <button
            className="btn btn-primary btn-block btn-reserve zw-booking-reserve"
            type="submit"
            disabled={booking || Boolean(quoteError && hasDates)}
          >
            {booking ? m.detail.reserving : m.detail.reserve}
          </button>

          <p className="booking-not-charged muted">{m.detail.notChargedYet}</p>

          {validQuote && (
            <div className={`zw-booking-breakdown${breakdownOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="zw-booking-breakdown__toggle"
                onClick={() => setBreakdownOpen((v) => !v)}
                aria-expanded={breakdownOpen}
              >
                <span>{quoteLoading ? '…' : t(m.detail.totalLabel, { amount: formatPrice(total) })}</span>
                <IconChevronRight size={14} className="zw-booking-breakdown__chevron" />
              </button>

              {breakdownOpen && (
                <ul className="zw-booking-breakdown__list">
                  <li>
                    <button type="button" className="zw-booking-breakdown__row" onClick={() => setFeeExplain('nights')}>
                      <span>
                        {formatPrice(nightlyDisplay)} × {t(m.detail.nightsCount, { count: String(nights) })}
                      </span>
                      <span>{formatPrice(grossSubtotal)}</span>
                    </button>
                  </li>
                  {cleaning > 0 && (
                    <li>
                      <button type="button" className="zw-booking-breakdown__row" onClick={() => setFeeExplain('cleaning')}>
                        <span className="zw-booking-breakdown__linkish">{m.detail.cleaningFee}</span>
                        <span>{formatPrice(cleaning)}</span>
                      </button>
                    </li>
                  )}
                  <li>
                    <button type="button" className="zw-booking-breakdown__row" onClick={() => setFeeExplain('service')}>
                      <span className="zw-booking-breakdown__linkish">{m.detail.serviceFee}</span>
                      <span>{formatPrice(serviceFee)}</span>
                    </button>
                  </li>
                  {occupancyTax > 0 && (
                    <li>
                      <button type="button" className="zw-booking-breakdown__row" onClick={() => setFeeExplain('tax')}>
                        <span className="zw-booking-breakdown__linkish">{m.detail.occupancyTax}</span>
                        <span>{formatPrice(occupancyTax)}</span>
                      </button>
                    </li>
                  )}
                  <li className="zw-booking-breakdown__total">
                    <span>{m.detail.breakdownTotal}</span>
                    <strong>{formatPrice(total)}</strong>
                  </li>
                </ul>
              )}
            </div>
          )}

          <button type="button" className="zw-booking-report" onClick={() => setReportOpen(true)}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
              <path d="M4 4v16M4 4l14 4-14 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{m.detail.reportListing}</span>
          </button>
        </form>
      </div>

      <DetailModal
        open={feeExplain != null}
        title={feeExplain ? feeExplainCopy[feeExplain].title : ''}
        onClose={() => setFeeExplain(null)}
      >
        {feeExplain && <p className="zw-booking-fee-explain">{feeExplainCopy[feeExplain].body}</p>}
      </DetailModal>

      <DetailModal open={reportOpen} title={m.detail.reportTitle} onClose={() => setReportOpen(false)}>
        <label className="zw-booking-report__field">
          <span>{m.detail.reportReason}</span>
          <select className="input" value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
            <option value="inaccurate">{m.detail.reportReasonInaccurate}</option>
            <option value="scam">{m.detail.reportReasonScam}</option>
            <option value="offensive">{m.detail.reportReasonOffensive}</option>
            <option value="other">{m.detail.reportReasonOther}</option>
          </select>
        </label>
        <label className="zw-booking-report__field">
          <span>{m.detail.reportDetails}</span>
          <textarea
            className="input"
            rows={3}
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setReportOpen(false);
            setReportDetails('');
          }}
        >
          {m.detail.reportSubmit}
        </button>
      </DetailModal>
    </div>
  );
}
