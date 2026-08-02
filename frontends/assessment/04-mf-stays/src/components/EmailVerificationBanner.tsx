import { useState } from 'react';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';

/** Site-wide banner when the logged-in user's email is not verified. */
export function EmailVerificationBanner() {
  const { user, loading, refresh } = useAuth();
  const { m } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading || !user || user.email_verified) return null;

  const onVerify = async () => {
    setBusy(true);
    setError(null);
    try {
      await staysApi.verifyAccount({ channel: 'email' });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : m.profile.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="zw-email-verify-banner" role="status">
      <p className="zw-email-verify-banner__text">{m.profile.emailUnverified}</p>
      <button type="button" className="btn btn-sm btn-outline" disabled={busy} onClick={() => void onVerify()}>
        {busy ? '…' : m.profile.verifyEmail}
      </button>
      {error ? <p className="zw-email-verify-banner__error">{error}</p> : null}
    </div>
  );
}
