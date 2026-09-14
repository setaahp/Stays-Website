import { useState } from 'react';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { localizeApiError } from '../lib/errorMessages';

type Props = {
  className?: string;
  compact?: boolean;
};

/** Inline booking gate — resend verification email. */
export function GuestEmailVerifyNotice({ className = '', compact = false }: Props) {
  const { refresh } = useAuth();
  const { m } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const onResend = async () => {
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      await staysApi.resendVerificationEmail();
      setSent(true);
      await refresh();
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : null));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={['zw-booking-gate-notice', 'zw-guest-email-gate', className].filter(Boolean).join(' ')} role="status">
      <p className="error">{m.detail.guestEmailVerifyRequired}</p>
      {!compact ? <p className="muted">{m.detail.guestEmailVerifyHint}</p> : null}
      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => void onResend()}>
        {busy ? '…' : m.profile.resendVerificationEmail}
      </button>
      {sent ? <p className="muted">{m.profile.verificationEmailSent}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}
