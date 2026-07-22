import { Link, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { fa } from '../i18n/fa';

/** Host-only pages: guests are sent home; anonymous users see login. */
export function RequireHost({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="container page">
        <p className="muted">{fa.detail.loading}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container page">
        <p>
          <Link to="/login">{fa.nav.login}</Link> تا بخش میزبانی را ببینی.
        </p>
      </div>
    );
  }

  if (!user.is_host) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
