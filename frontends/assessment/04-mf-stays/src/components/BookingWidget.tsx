import { useEffect, useRef, useState, type FormEvent } from 'react';

import { AvailabilityCalendar, type AvailabilityMap } from './AvailabilityCalendar';

import { formatWhoLabel, GuestCountsPanel, totalPayingGuests, type GuestCounts } from './GuestCountsPicker';

import { en, t } from '../i18n/en';

import { selectDateRange } from '../utils/dateSelection';
import { compareIso, nightsBetween } from '../utils/dates';



type Props = {

  pricePerNight: number;

  cleaningFee: number;

  maxGuests: number;

  instantBook: boolean;

  checkIn: string;

  checkOut: string;

  guestCounts: GuestCounts;

  availDays: AvailabilityMap;

  calYear: number;

  calMonth: number;

  onMonthChange: (year: number, month: number) => void;

  onCheckInChange: (v: string) => void;

  onCheckOutChange: (v: string) => void;

  onGuestCountsChange: (counts: GuestCounts) => void;

  onBook: (e: FormEvent) => void;

  messageToHost?: string;

  onMessageToHostChange?: (value: string) => void;

  booking: boolean;

  error: string | null;

  embedded?: boolean;

  onSelectDate?: (date: string) => void;

  onClearDates?: () => void;

  canSelectDate?: (iso: string, status: import('./AvailabilityCalendar').DayStatus) => boolean;

};



function formatShortDate(iso: string) {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}



export function BookingWidget({

  pricePerNight,

  cleaningFee,

  maxGuests,

  instantBook,

  checkIn,

  checkOut,

  guestCounts,

  availDays,

  calYear,

  calMonth,

  onMonthChange,

  onCheckInChange,

  onCheckOutChange,

  onGuestCountsChange,

  onBook,

  messageToHost = '',

  onMessageToHostChange,

  booking,

  error,

  embedded = true,

  onSelectDate: onSelectDateProp,

  onClearDates,

  canSelectDate,

}: Props) {

  const [pickerOpen, setPickerOpen] = useState(false);

  const [guestOpen, setGuestOpen] = useState(false);

  const [pickPhase, setPickPhase] = useState<'check-in' | 'check-out'>('check-in');

  const pickerRef = useRef<HTMLDivElement>(null);

  const guestRef = useRef<HTMLDivElement>(null);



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
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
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



  const nights =
    checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;

  const subtotal = nights * pricePerNight;

  const service = Math.round(subtotal * 0.12);

  const total = subtotal + cleaningFee + service;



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
    const next = selectDateRange(date, checkIn, checkOut);
    onCheckInChange(next.checkIn);
    onCheckOutChange(next.checkOut);
    if (next.completed) setPickerOpen(false);
    else setPickPhase('check-out');
  };



  const clearDates = () => {
    if (onClearDates) {
      onClearDates();
    } else {
      onCheckInChange('');
      onCheckOutChange('');
    }
    setPickPhase('check-in');
  };



  return (

    <div className={`booking-widget${embedded ? '' : ' booking-widget--mobile'}`}>

      <form onSubmit={onBook} className="booking-sticky__form">

        <div className="booking-date-trigger" ref={pickerRef}>

          <button

            type="button"

            className={`booking-date-trigger__cell${pickPhase === 'check-in' && pickerOpen ? ' is-active' : ''}`}

            onClick={() => openPicker('check-in')}

          >

            <span className="booking-date-trigger__label">{en.detail.checkIn}</span>

            <span
              className={`booking-date-trigger__value${checkIn ? '' : ' booking-date-trigger__value--placeholder'}`}
            >
              {checkIn ? formatShortDate(checkIn) : en.detail.addDate}
            </span>

          </button>

          <button

            type="button"

            className={`booking-date-trigger__cell${pickPhase === 'check-out' && pickerOpen ? ' is-active' : ''}`}

            onClick={() => openPicker('check-out')}

          >

            <span className="booking-date-trigger__label">{en.detail.checkOut}</span>

            <span
              className={`booking-date-trigger__value${checkOut ? '' : ' booking-date-trigger__value--placeholder'}`}
            >
              {checkOut ? formatShortDate(checkOut) : en.detail.addDate}
            </span>

          </button>



          {pickerOpen && (
            <div className="booking-date-popover">
              <p className="booking-date-popover__hint">
                {checkIn && !checkOut ? en.detail.selectCheckOut : en.detail.selectCheckIn}
              </p>
              <AvailabilityCalendar

                year={calYear}

                month={calMonth}

                months={2}

                days={availDays}

                variant="guest"

                showLegend={false}

                selectable

                compact

                mini

                checkIn={checkIn}

                checkOut={checkOut}

                onMonthChange={onMonthChange}

                onSelectDate={handleSelectDate}

                canSelectDate={canSelectDate}

              />

              <div className="booking-date-popover__foot">

                <button type="button" className="btn btn-ghost btn-sm" onClick={clearDates}>

                  {en.detail.clearDates}

                </button>

                <button type="button" className="btn btn-outline btn-sm" onClick={() => setPickerOpen(false)}>

                  {en.detail.closeCalendar}

                </button>

              </div>

            </div>

          )}

        </div>



        <div className="booking-guests-trigger" ref={guestRef}>

          <button

            type="button"

            className={`booking-guests-trigger__btn${guestOpen ? ' is-active' : ''}`}

            onClick={openGuests}

          >

            <span className="booking-date-trigger__label">{en.detail.guestCount}</span>

            <span className="booking-date-trigger__value">{formatWhoLabel(guestCounts)}</span>

          </button>

          {guestOpen && (

            <div className="booking-guests-popover search-bar__popover search-bar__popover--who">

              <GuestCountsPanel

                counts={guestCounts}

                onChange={onGuestCountsChange}

                maxGuests={maxGuests}

              />

            </div>

          )}

        </div>



        {onMessageToHostChange && (
          <label className="booking-message-host">
            <span className="booking-date-trigger__label">Message to host</span>
            <textarea
              className="input booking-message-host__input"
              rows={2}
              maxLength={500}
              placeholder="Share arrival time or special requests (optional)"
              value={messageToHost}
              onChange={(e) => onMessageToHostChange(e.target.value)}
            />
          </label>
        )}



        {nights > 0 && (
          <div className="booking-sticky__breakdown">
            <div className="row">
              <span>
                ${pricePerNight} × {t(en.detail.nights, { count: nights })}
              </span>
              <span>${subtotal}</span>
            </div>
            {cleaningFee > 0 && (
              <div className="row muted">
                <span>{en.detail.cleaningFee}</span>
                <span>${cleaningFee}</span>
              </div>
            )}
            <div className="row muted">
              <span>{en.detail.serviceFee}</span>
              <span>${service}</span>
            </div>
            <div className="row booking-sticky__total">
              <span>{en.detail.total}</span>
              <span>${total}</span>
            </div>
          </div>
        )}

        {error && <p className="error booking-widget__error">{error}</p>}

        {instantBook && (
          <p className="booking-instant-hint muted">
            {nights > 0 ? 'Instant book — confirm in one step' : 'Instant book available'}
          </p>
        )}

        <button

          className="btn btn-primary btn-block btn-reserve"

          type="submit"

          disabled={booking || !checkIn || !checkOut || totalPayingGuests(guestCounts) < 1}

        >

          {booking ? en.detail.reserving : instantBook ? en.detail.reserve : en.detail.requestBook}

        </button>

        {(checkIn || checkOut) && !pickerOpen && (
          <button type="button" className="booking-clear-dates" onClick={clearDates}>
            {en.detail.clearDates}
          </button>
        )}

        <p className="booking-not-charged muted">{en.detail.notChargedYet}</p>

      </form>

    </div>

  );

}


