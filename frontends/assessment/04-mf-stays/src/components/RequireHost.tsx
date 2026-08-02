import { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';

/** Host-only pages: requires host mode + is_host capability. */
export function RequireHost({ children }: { children: ReactNode }) {
  const { user, loading, viewMode, setViewMode } = useAuth();
  const { m } = useI18n();

  // Deep links (e.g. leave_review → /host/bookings/:id) may arrive while still in guest
  // chrome. Enter host mode instead of bouncing to home / become-host.
  useEffect(() => {
    if (user?.is_host && viewMode !== 'host') {
      void setViewMode('host');
    }
  }, [user?.is_host, viewMode, setViewMode]);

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
    return <Navigate to="/host/new-listing" replace />;
  }

  if (viewMode !== 'host') {
    return (
      <div className="container page">
        <p className="muted">{m.detail.loading}</p>
      </div>
    );
  }

  return <>{children}</>;
}
