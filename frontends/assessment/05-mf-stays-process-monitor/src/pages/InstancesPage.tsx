import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type WorkflowInstanceSummary } from '../api/client';
import { useAuth } from '../context/AuthContext';

const TYPE_LABELS: Record<string, string> = {
  home: 'Home',
  experience: 'Experience',
  service: 'Service',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString();
}

export function InstancesPage() {
  const { user, loading: authLoading, error: authError } = useAuth();
  const [items, setItems] = useState<WorkflowInstanceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    staysApi
      .listMyWorkflows()
      .then((res) => setItems(res.data))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading) {
    return <p className="muted page-pad">Loading session…</p>;
  }

  if (!user) {
    return (
      <div className="page-pad panel">
        <h1>Process Dashboard</h1>
        <p className="muted">
          {authError || 'Sign in on Stays first, then return here. The same browser session is shared.'}
        </p>
        <a className="btn btn-primary" href="http://127.0.0.1:3024/stays/login">
          Open Stays login
        </a>
      </div>
    );
  }

  return (
    <div className="page-pad">
      <header className="page-header">
        <div>
          <h1>Process Dashboard</h1>
          <p className="muted">Become a Host workflows — synced from database</p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            setLoading(true);
            staysApi
              .listMyWorkflows()
              .then((res) => setItems(res.data))
              .catch((e: Error) => setError(e.message))
              .finally(() => setLoading(false));
          }}
        >
          Refresh
        </button>
      </header>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Loading workflows…</p>}

      {!loading && items.length === 0 && (
        <div className="panel">
          <p>No workflow sessions yet.</p>
          <a className="btn btn-primary" href="http://127.0.0.1:3024/stays/host/new-listing">
            Start Become a Host
          </a>
        </div>
      )}

      {items.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Workflow ID</th>
                <th>Type</th>
                <th>Status</th>
                <th>Current step</th>
                <th>Listing</th>
                <th>Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.workflow_id}>
                  <td>
                    <code className="mono">{row.workflow_id.slice(0, 8)}…</code>
                  </td>
                  <td>{TYPE_LABELS[row.type] ?? row.type}</td>
                  <td>
                    <span className={`chip chip--${row.status.toLowerCase()}`}>{row.status}</span>
                  </td>
                  <td>{row.current_step}</td>
                  <td>{row.listing_id ?? '—'}</td>
                  <td>{formatDate(row.updated_at)}</td>
                  <td>
                    <Link className="btn btn-sm btn-primary" to={`/instances/${row.workflow_id}`}>
                      View progress
                    </Link>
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
