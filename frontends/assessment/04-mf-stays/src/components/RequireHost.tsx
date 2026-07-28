import { Link, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';

/** Host-only pages: guests are sent home; anonymous users see login. */
export function RequireHost({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { m } = useI18n();

  if (loading) {
    return (
      <div className="container page">
        <p className="muted">{m.detail.loading}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container page">
        <p>
          <Link to="/login">{m.nav.login}</Link> تا بخش میزبانی را ببینی.
        </p>
      </div>
    );
  }

  if (!user.is_host) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
