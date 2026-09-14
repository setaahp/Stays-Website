import { useEffect, useState } from 'react';
import { staysApi, type Booking, type CancelPreview } from '../api/client';
import { useCurrency } from '../context/CurrencyContext';
import { useI18n } from '../i18n/LocaleContext';
import {
  cancellationPolicyLines,
  cancellationPolicyName,
} from '../utils/cancellationCopy';
import { asDateStr } from '../utils/dates';
import { formatJalaliShort } from '../utils/jalaali';
import { DetailModal } from './detail/DetailModal';

type Props = {
  open: boolean;
  bookingId: number;
  listingTitle?: string;
  initiatorRole?: 'guest' | 'host';
  onClose: () => void;
  onCancelled: (booking: Booking) => void;
};

const REASON_KEYS = [
  'changeOfPlans',
  'foundAlternative',
  'hostIssue',
  'weather',
  'other',
] as const;

function formatDeadline(iso: string, locale: string) {
  const day = asDateStr(iso);
  if (!day) return '';
  if (locale === 'fa') return formatJalaliShort(day);
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function CancelReservationModal({
  open,
  bookingId,
  listingTitle,
  initiatorRole = 'guest',
  onClose,
  onCancelled,
}: Props) {
  const { m, t, locale } = useI18n();
  const { formatPrice } = useCurrency();
  const [preview, setPreview] = useState<CancelPreview | null>(null);
  const [reasonKey, setReasonKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPreview(null);
      setReasonKey('');
      setError(null);
      setBusy(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    staysApi
      .cancelPreview(bookingId)
      .then((p) => {
        if (!cancelled) setPreview(p);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : m.trips.cancelPreviewFailed);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, bookingId, m.trips.cancelPreviewFailed]);

  const policyLabel = (policy: string | undefined) =>
    cancellationPolicyName(policy, m.detail.policyNames as Record<string, string>);

  const policyLines = (policy: string | undefined) => cancellationPolicyLines(policy, m);

  const reasonLabel = (key: string) => {
    const map = m.trips.cancelReasons as Record<string, string>;
    return map[key] ?? key;
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const reason = reasonKey ? reasonLabel(reasonKey) : undefined;
      const r = await staysApi.cancelBooking(bookingId, {
        reason,
        initiator_role: initiatorRole,
      });
      onCancelled(r.data);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : m.trips.cancelFailed);
    } finally {
      setBusy(false);
    }
  };

  const deadlineIso = preview?.free_cancellation_before || null;
  const tierNow = preview?.cancel_tier_now;

  return (
    <DetailModal open={open} title={m.trips.cancelModalTitle} onClose={onClose} className="zw-cancel-modal">
      {listingTitle && <p className="zw-cancel-modal__listing">{listingTitle}</p>}

      {loading && <p className="muted">{m.trips.cancelLoadingPreview}</p>}
      {error && <p className="error">{error}</p>}

      {preview && !loading && (
        <>
          <div className="zw-cancel-modal__refund" role="status">
            <span className="zw-cancel-modal__refund-label">{m.trips.refundAmountLabel}</span>
            <strong className="zw-cancel-modal__refund-amount">
              {formatPrice(Number(preview.refund_amount))}
            </strong>
            {preview.refund_percent != null && (
              <span className="muted">
                {t(m.trips.refundPercent, { percent: String(preview.refund_percent) })}
              </span>
            )}
          </div>

          {deadlineIso && (
            <p className="muted">
              {t(m.trips.freeCancelUntil, { date: formatDeadline(deadlineIso, locale) })}
            </p>
          )}
          {!deadlineIso && tierNow === 'partial' && (
            <p className="muted">{m.trips.partialRefundNow}</p>
          )}

          <div className="zw-cancel-policy zw-cancel-modal__policy">
            <strong className="zw-cancel-policy__name">{policyLabel(preview.policy)}</strong>
            <ul className="zw-cancel-policy__lines">
              {policyLines(preview.policy).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          {Number(preview.refund_amount) <= 0 && (
            <p className="muted zw-cancel-modal__none">{m.trips.noRefundNote}</p>
          )}

          <label className="zw-cancel-modal__field">
            <span>
              {m.trips.cancelReason}{' '}
              <span className="muted">({m.checkout.optional})</span>
            </span>
            <select
              className="input"
              value={reasonKey}
              onChange={(e) => setReasonKey(e.target.value)}
            >
              <option value="">{m.trips.cancelReasonNone}</option>
              {REASON_KEYS.map((key) => (
                <option key={key} value={key}>
                  {reasonLabel(key)}
                </option>
              ))}
            </select>
          </label>

          <p className="muted zw-cancel-modal__refund-note">{m.trips.refundProcessingNote}</p>

          <div className="zw-cancel-modal__actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
              {m.wishlist.cancel}
            </button>
            <button
              type="button"
              className="btn btn-primary zw-cancel-modal__confirm"
              onClick={() => void confirm()}
              disabled={busy}
            >
              {busy ? m.trips.cancelling : m.trips.confirmCancel}
            </button>
          </div>
        </>
      )}
    </DetailModal>
  );
}
