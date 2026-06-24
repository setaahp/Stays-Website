import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { staysApi, type WorkflowProgress } from '../api/client';
import { ProcessTracker } from '../components/ProcessTracker';
import { useAuth } from '../context/AuthContext';

const TYPE_LABELS: Record<string, string> = {
  home: 'Home',
  experience: 'Experience',
  service: 'Service',
};

export function ProcessDashboardPage() {
  const { workflowId } = useParams<{ workflowId: string }>();
  const { user, loading: authLoading } = useAuth();
  const [progress, setProgress] = useState<WorkflowProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !workflowId) return;
    setLoading(true);
    staysApi
      .getWorkflowProgress(workflowId)
      .then((res) => setProgress(res.data))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [user, workflowId]);

  if (authLoading) return <p className="muted page-pad">Loading…</p>;
  if (!user) {
    return (
      <div className="page-pad panel">
        <p>Log in via Stays to view this workflow.</p>
        <a className="btn btn-primary" href="http://127.0.0.1:3024/stays/login">
          Stays login
        </a>
      </div>
    );
  }

  const resumeUrl = progress
    ? `http://127.0.0.1:3024/stays/host/new-listing?workflowId=${progress.workflow_id}&step=${progress.current_step}${
        progress.listing_id ? `&draftId=${progress.listing_id}` : ''
      }`
    : '#';

  return (
    <div className="page-pad">
      <Link to="/instances" className="back-link">
        ← All instances
      </Link>

      <header className="page-header">
        <div>
          <h1>Process Dashboard</h1>
          <p className="muted mono">{workflowId}</p>
        </div>
        {progress?.status === 'Draft' && (
          <a className="btn btn-primary" href={resumeUrl}>
            Resume wizard
          </a>
        )}
      </header>

      {loading && <p className="muted">Loading progress from database…</p>}
      {error && <p className="error">{error}</p>}

      {progress && (
        <div className="panel">
          <dl className="meta-grid">
            <div>
              <dt>Type</dt>
              <dd>{TYPE_LABELS[progress.type] ?? progress.type}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <span className={`chip chip--${progress.status.toLowerCase()}`}>{progress.status}</span>
              </dd>
            </div>
            <div>
              <dt>Current step (DB)</dt>
              <dd>
                <strong>{progress.current_step}</strong>
              </dd>
            </div>
            <div>
              <dt>Completed steps</dt>
              <dd>{progress.completed_steps.join(', ') || '—'}</dd>
            </div>
            <div>
              <dt>Listing draft</dt>
              <dd>{progress.listing_id ?? '—'}</dd>
            </div>
            {progress.updated_at && (
              <div>
                <dt>Last updated</dt>
                <dd>{new Date(progress.updated_at).toLocaleString()}</dd>
              </div>
            )}
          </dl>

          <h2 className="section-title">Step progress</h2>
          <p className="muted section-lead">
            States are computed from <code>current_step</code> and <code>data._meta.completed_steps</code> in
            the database — not from client guesses.
          </p>
          <ProcessTracker steps={progress.steps} />
        </div>
      )}
    </div>
  );
}
