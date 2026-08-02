import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';

/**
 * Legacy /host/become URL — no separate gate.
 * Hosting starts in the listing wizard; is_host flips on publish.
 */
export function BecomeHostPage() {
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
    return <Navigate to="/signup?intent=host" replace />;
  }

  if (user.is_host) {
    return <Navigate to="/host/listings" replace />;
  }

  return <Navigate to="/host/new-listing" replace />;
}
