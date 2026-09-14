import { useEffect, useState } from 'react';
import { staysApi, type Booking } from '../api/client';
import { useCurrency } from '../context/CurrencyContext';
import { useI18n } from '../i18n/LocaleContext';
import { isDemoChromeEnabled } from '../config/launchScope';

const DEMO_CARD = '4242424242424242';

type Props = {
  open: boolean;
  bookingId: number | null;
  listingTitle: string;
  totalPrice: number;
  onClose: () => void;
  onSuccess: (booking: Booking) => void;
};

function formatCardInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function DemoPaymentModal({ open, bookingId, listingTitle, totalPrice, onClose, onSuccess }: Props) {
  const { m } = useI18n();
  const { formatPrice } = useCurrency();
  const [cardNumber, setCardNumber] = useState('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCardNumber('4242 4242 4242 4242');
    setPaying(false);
    setError(null);
  }, [open, bookingId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || bookingId == null) return null;

  const digits = cardNumber.replace(/\D/g, '');

  const handlePay = async () => {
    if (digits.length < 16) {
      setError('شماره کارت باید ۱۶ رقم باشد');
      return;
    }
    if (digits !== DEMO_CARD) {
      setError('کارت نامعتبر است. از کارت دمو استفاده کنید.');
      return;
    }
    setPaying(true);
    setError(null);
    try {
      const res = await staysApi.payBooking(bookingId);
      onSuccess(res.data);
      onClose();
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      const code = err.code || '';
      const msg = err instanceof Error ? err.message : 'پرداخت ناموفق بود';
      if (code === 'HOST_STRIPE_NOT_ACTIVE' || /HOST_STRIPE_NOT_ACTIVE|not completed Stripe/i.test(msg)) {
        setError(m.demoPayment.hostStripeNotActive);
      } else if (code === 'HOST_STRIPE_REQUIRED' || /HOST_STRIPE_REQUIRED|not connected a Stripe/i.test(msg)) {
        setError(m.demoPayment.hostStripeRequired);
      } else if (/host approval|تأیید میزبان|AWAITING_HOST/i.test(msg)) {
        setError('تا قبل از تأیید میزبان امکان پرداخت نیست');
      } else {
        setError(msg);
      }
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="modal-backdrop demo-payment-modal" role="presentation" onClick={onClose}>
      <div
        className="modal-card demo-payment-modal__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-payment-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="demo-payment-modal__head">
          <h2 id="demo-payment-title">درگاه پرداخت نمادین</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {isDemoChromeEnabled() && (
        <p className="zw-demo-banner demo-payment-modal__banner">{m.demoPayment.banner}</p>
        )}

        <p className="muted demo-payment-modal__listing">{listingTitle}</p>
        <p className="demo-payment-modal__amount">
          مبلغ قابل پرداخت: <strong>{formatPrice(totalPrice)}</strong>
        </p>

        <label className="demo-payment-modal__field">
          <span>شماره کارت نمادین</span>
          <input
            className="input"
            inputMode="numeric"
            autoComplete="off"
            placeholder="4242 4242 4242 4242"
            value={cardNumber}
            onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
          />
          <span className="demo-payment-modal__hint muted">
            کارت دمو: {DEMO_CARD.replace(/(\d{4})/g, '$1 ').trim()}
          </span>
        </label>

        {error && <p className="error">{error}</p>}

        <div className="demo-payment-modal__actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={paying}>
            انصراف
          </button>
          <button type="button" className="btn btn-primary btn-reserve" onClick={handlePay} disabled={paying}>
            {paying ? 'در حال پرداخت…' : 'پرداخت موفق'}
          </button>
        </div>

        <p className="demo-payment-modal__secure muted">🔒 پرداخت آزمایشی — بدون اتصال به درگاه واقعی</p>
      </div>
    </div>
  );
}
