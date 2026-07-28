import { useEffect, useState } from 'react';
import { staysApi, type Booking, type CancelPreview } from '../api/client';
import { useCurrency } from '../context/CurrencyContext';
import { useI18n } from '../i18n/LocaleContext';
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

export function CancelReservationModal({
  open,
  bookingId,
  listingTitle,
  initiatorRole = 'guest',
  onClose,
  onCancelled,
}: Props) {
  const { m, t } = useI18n();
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

  const policyLabel = (policy: string | undefined) => {
    const names = m.detail.policyNames as Record<string, string>;
    if (!policy) return names.moderate;
    return names[policy] ?? policy;
  };

  const policySummary = (policy: string | undefined) => {
    if (policy === 'flexible') return m.detail.policyFlexibleShort;
    if (policy === 'strict') return m.detail.policyStrictShort;
    return m.detail.policyModerateShort;
  };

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

          <p className="zw-cancel-modal__policy">
            <strong>{policyLabel(preview.policy)}</strong>
            {' — '}
            {policySummary(preview.policy)}
          </p>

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

          <p className="muted zw-cancel-modal__stripe">{m.trips.stripeRefundNote}</p>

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
