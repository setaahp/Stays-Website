import { useState } from 'react';
import { staysApi, type Booking } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';
import { useToast } from './Toast';
import {
  canCheckInBooking,
  canCheckOutBooking,
  canCompleteStay,
  isTerminalBookingStatus,
} from '../utils/bookingStatusLabel';

type Props = {
  booking: Booking;
  onUpdated: (b: Booking) => void;
  compact?: boolean;
  /** Guest never gets check-in/check-out; those are host-only actions. */
  role?: 'guest' | 'host';
};

/**
 * Stay lifecycle actions — UI only; server FSM validates transitions.
 * Hidden for terminal states and when no action is valid for current status.
 * Check-in / check-out are host-only; guests can only view status.
 */
export function BookingLifecycleActions({ booking, onUpdated, compact, role = 'host' }: Props) {
  const { m } = useI18n();
  const { showToast } = useToast();
  const [busy, setBusy] = useState<'in' | 'out' | 'done' | null>(null);

  if (isTerminalBookingStatus(booking.status)) return null;

  const isHost = role === 'host';
  const showIn = isHost && canCheckInBooking(booking.status);
  const showOut = isHost && canCheckOutBooking(booking.status);
  const showComplete = isHost && canCompleteStay(booking.status);

  if (!showIn && !showOut && !showComplete) return null;

  async function run(kind: 'in' | 'out' | 'done') {
    setBusy(kind);
    try {
      const res =
        kind === 'in'
          ? await staysApi.checkInBooking(booking.id)
          : kind === 'out'
            ? await staysApi.checkOutBooking(booking.id)
            : await staysApi.completeBooking(booking.id);
      onUpdated(res.data);
      showToast(
        kind === 'in'
          ? m.bookingDetail.checkInDone
          : kind === 'out'
            ? m.bookingDetail.checkOutDone
            : m.bookingDetail.completeDone,
        'success',
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.bookingDetail.lifecycleFailed, 'error');
    } finally {
      setBusy(null);
    }
  }

  const btnClass = compact ? 'btn btn-outline btn-sm' : 'btn btn-outline';

  return (
    <div className="zw-booking-lifecycle" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {showIn && (
        <button
          type="button"
          className={compact ? 'btn btn-primary btn-sm' : 'btn btn-primary'}
          disabled={busy != null}
          onClick={() => void run('in')}
        >
          {busy === 'in' ? '…' : m.bookingDetail.checkIn}
        </button>
      )}
      {showOut && (
        <button
          type="button"
          className={btnClass}
          disabled={busy != null}
          onClick={() => void run('out')}
        >
          {busy === 'out' ? '…' : m.bookingDetail.checkOut}
        </button>
      )}
      {showComplete && (
        <button
          type="button"
          className={btnClass}
          disabled={busy != null}
          onClick={() => void run('done')}
        >
          {busy === 'done' ? '…' : m.bookingDetail.completeStay}
        </button>
      )}
    </div>
  );
}
