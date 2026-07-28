import { useState } from 'react';
import { staysApi, type Booking, type TripChangePreview } from '../api/client';
import { useCurrency } from '../context/CurrencyContext';
import { useI18n } from '../i18n/LocaleContext';

type Props = {
  booking: Booking;
  onSubmitted?: (request: Booking, preview: TripChangePreview) => void;
};

function kindLabel(
  kind: string,
  m: { changeDates: string; extend: string; shorten: string },
): string {
  if (kind === 'extend') return m.extend;
  if (kind === 'shorten') return m.shorten;
  return m.changeDates;
}

/** Guest requests change dates / extend / shorten — host approves via existing respond flow. */
export function TripChangeRequest({ booking, onSubmitted }: Props) {
  const { m } = useI18n();
  const { formatPrice } = useCurrency();
  const tc = m.tripChange;
  const [open, setOpen] = useState(false);
  const [checkIn, setCheckIn] = useState(booking.check_in);
  const [checkOut, setCheckOut] = useState(booking.check_out);
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<TripChangePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canChange =
    [
      'pending',
      'pending_approval',
      'request_submitted',
      'waiting_for_host_approval',
      'waiting_for_payment',
    ].includes(booking.status) &&
    !booking.amends_booking_id &&
    (booking.booking_kind ?? 'stay') === 'stay';

  if (!canChange) return null;

  async function runPreview() {
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      const r = await staysApi.previewTripChange(booking.id, {
        check_in: checkIn,
        check_out: checkOut,
      });
      setPreview(r.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : tc.failed);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!window.confirm(tc.confirmSubmit)) return;
    setBusy(true);
    setError(null);
    try {
      const r = await staysApi.requestTripChange(booking.id, {
        check_in: checkIn,
        check_out: checkOut,
        message: message.trim() || undefined,
      });
      setOpen(false);
      setPreview(null);
      onSubmitted?.(r.data, r.preview);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : tc.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="zw-trip-change">
      {!open ? (
        <button type="button" className="btn btn-outline" onClick={() => setOpen(true)}>
          {tc.requestChange}
        </button>
      ) : (
        <div className="zw-booking-detail__card" style={{ marginTop: 8 }}>
          <h3 style={{ marginTop: 0 }}>{tc.title}</h3>
          <p className="muted">{tc.hint}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <label className="field" style={{ margin: 0 }}>
              {tc.newCheckIn}
              <input
                className="input"
                type="date"
                value={checkIn}
                onChange={(e) => {
                  setCheckIn(e.target.value);
                  setPreview(null);
                }}
              />
            </label>
            <label className="field" style={{ margin: 0 }}>
              {tc.newCheckOut}
              <input
                className="input"
                type="date"
                value={checkOut}
                onChange={(e) => {
                  setCheckOut(e.target.value);
                  setPreview(null);
                }}
              />
            </label>
          </div>
          <label className="field" style={{ marginTop: 12, display: 'block' }}>
            {tc.message}
            <input
              className="input"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={tc.messagePlaceholder}
            />
          </label>
          {error && <p className="error">{error}</p>}
          {preview && (
            <div className="muted" style={{ marginTop: 12 }}>
              <p>
                <strong>{kindLabel(preview.change_kind, tc)}</strong>
                {' · '}
                {preview.nights.toLocaleString('fa-IR')} {m.bookingDetail.nights}
              </p>
              <p>
                {tc.previousTotal}: {formatPrice(preview.previous_total)} → {tc.newTotal}:{' '}
                {formatPrice(preview.new_total)}
                {preview.price_delta !== 0 && (
                  <>
                    {' '}
                    ({preview.price_delta > 0 ? '+' : ''}
                    {formatPrice(preview.price_delta)})
                  </>
                )}
              </p>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => void runPreview()}>
              {busy && !preview ? '…' : tc.previewPrice}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || !preview}
              onClick={() => void submit()}
            >
              {tc.submit}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setPreview(null);
                setError(null);
              }}
            >
              {m.hostDash.cancel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
