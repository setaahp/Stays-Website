import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { staysApi, type ShabaReviewItem } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { localizeApiError } from '../lib/errorMessages';

function maskSheba(sheba: string | null | undefined): string {
  const raw = (sheba ?? '').replace(/\s/g, '').toUpperCase();
  if (raw.length < 8) return raw || '—';
  return `${raw.slice(0, 4)}…${raw.slice(-4)}`;
}

export function AdminShabaReviewPage() {
  const { user, loading: authLoading } = useAuth();
  const { m } = useI18n();
  const [items, setItems] = useState<ShabaReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    staysApi
      .listPendingShabaReviews()
      .then((r) => setItems(r.data))
      .catch((e) => setError(localizeApiError(e instanceof Error ? e.message : null)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user?.is_admin) return;
    reload();
  }, [user?.is_admin, reload]);

  const review = async (id: number, status: 'verified' | 'rejected') => {
    setBusyId(id);
    setError(null);
    try {
      await staysApi.reviewHostShaba(id, status);
      setItems((prev) => prev.filter((row) => row.id !== id));
    } catch (e) {
      setError(localizeApiError(e instanceof Error ? e.message : null));
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="container page">
        <p className="muted">{m.adminShaba.loading}</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: '/admin/shaba' }} />;
  }

  if (!user.is_admin) {
    return (
      <div className="container page">
        <p className="error">{m.adminShaba.forbidden}</p>
        <Link to="/">{m.checkout.backHome}</Link>
      </div>
    );
  }

  return (
    <div className="container page zw-admin-shaba">
      <header className="zw-admin-shaba__head">
        <div>
          <h1>{m.adminShaba.title}</h1>
          <p className="muted">{m.adminShaba.subtitle}</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={reload} disabled={loading}>
          {m.adminShaba.refresh}
        </button>
      </header>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="muted">{m.adminShaba.loading}</p>
      ) : items.length === 0 ? (
        <p className="muted">{m.adminShaba.empty}</p>
      ) : (
        <div className="zw-admin-shaba__table-wrap">
          <table className="zw-admin-shaba__table">
            <thead>
              <tr>
                <th>{m.adminShaba.colHost}</th>
                <th>{m.adminShaba.colEmail}</th>
                <th>{m.adminShaba.colSheba}</th>
                <th>{m.adminShaba.colOwner}</th>
                <th>{m.adminShaba.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td>{row.full_name || `#${row.id}`}</td>
                  <td>{row.email}</td>
                  <td dir="ltr">{maskSheba(row.shaba_number)}</td>
                  <td>{row.shaba_owner_name || '—'}</td>
                  <td className="zw-admin-shaba__actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === row.id}
                      onClick={() => void review(row.id, 'verified')}
                    >
                      {busyId === row.id ? m.adminShaba.working : m.adminShaba.approve}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busyId === row.id}
                      onClick={() => void review(row.id, 'rejected')}
                    >
                      {m.adminShaba.reject}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
