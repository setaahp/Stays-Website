import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';

export function VerifyEmailPage() {
  const { m } = useI18n();
  const { refresh } = useAuth();
  const [params] = useSearchParams();
  const token = params.get('token')?.trim() ?? '';
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage(m.profile.verifyEmailInvalid);
      return;
    }
    let cancelled = false;
    staysApi
      .verifyEmail(token)
      .then(async () => {
        if (cancelled) return;
        await refresh();
        setStatus('ok');
        setMessage(m.profile.verifyEmailDone);
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(err instanceof Error ? err.message : m.profile.verifyEmailInvalid);
      });
    return () => {
      cancelled = true;
    };
  }, [token, m.profile.verifyEmailDone, m.profile.verifyEmailInvalid, refresh]);

  return (
    <div className="container page">
      <h1>{m.profile.verifyEmailTitle}</h1>
      {status === 'loading' ? <p className="muted">{m.profile.verifyEmailLoading}</p> : null}
      {status === 'ok' ? <p className="zw-verify-email__ok">{message}</p> : null}
      {status === 'error' ? <p className="error">{message}</p> : null}
      <p>
        <Link to="/">{m.checkout.backHome}</Link>
      </p>
    </div>
  );
}
