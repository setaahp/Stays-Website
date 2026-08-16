import { useState } from 'react';
import type { Booking } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';
import { IconKey } from '../design-system/icons';
import { checkInDateTimeReached, formatListingClock } from '../utils/staySchedule';

type Props = {
  booking: Booking;
};

/**
 * Guest self check-in / access instructions — visible only after listing check-in datetime.
 */
export function SelfCheckInCard({ booking }: Props) {
  const { m, t } = useI18n();
  const [revealed, setRevealed] = useState(false);

  const kind = booking.booking_kind ?? booking.offering_type;
  if (kind === 'service' || kind === 'experience') return null;

  const status = String(booking.status ?? '').toLowerCase();
  if (['cancelled', 'cancelled_by_guest', 'cancelled_by_host', 'declined_by_host', 'rejected', 'expired_approval', 'expired_payment', 'refunded'].includes(status)) {
    return null;
  }

  const reached = checkInDateTimeReached(
    booking.check_in,
    booking.check_in_time,
    booking.check_in_at,
  );
  if (!reached) return null;

  const checkInTime = formatListingClock(booking.check_in_time, '15:00');
  const checkOutTime = formatListingClock(booking.check_out_time, '11:00');
  const instructions =
    (booking.access_instructions ?? '').trim() || m.bookingDetail.selfCheckInFallback;

  return (
    <section className="zw-booking-detail__card zw-self-checkin" style={{ marginBottom: 16 }}>
      <div className="zw-self-checkin__head">
        <IconKey size={20} className="zw-self-checkin__icon" />
        <div>
          <h2 className="zw-self-checkin__title">{m.bookingDetail.selfCheckInTitle}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {t(m.bookingDetail.selfCheckInHint, { time: checkInTime })}
          </p>
        </div>
      </div>

      <dl className="zw-self-checkin__times">
        <div>
          <dt>{m.bookingDetail.checkInFrom}</dt>
          <dd>{checkInTime}</dd>
        </div>
        <div>
          <dt>{m.bookingDetail.checkOutBy}</dt>
          <dd>{checkOutTime}</dd>
        </div>
      </dl>

      {!revealed ? (
        <button type="button" className="btn btn-primary" onClick={() => setRevealed(true)}>
          {m.bookingDetail.revealAccess}
        </button>
      ) : (
        <div className="zw-self-checkin__instructions" role="region" aria-live="polite">
          <h3>{m.bookingDetail.accessInstructions}</h3>
          <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{instructions}</p>
        </div>
      )}
    </section>
  );
}
