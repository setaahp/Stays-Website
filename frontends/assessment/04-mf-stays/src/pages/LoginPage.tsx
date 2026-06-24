import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [loginId, setLoginId] = useState('demo_guest');
  const [password, setPassword] = useState('stays-demo');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(loginId, password);
      nav('/');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Welcome back</h1>
        <p className="muted">Sign in with email, username, or display name</p>
        <form onSubmit={submit} className="form-stack" style={{ maxWidth: 'none', marginTop: 20 }}>
          <label className="field">
            Email, username, or name
            <input
              className="input"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="demo_guest or guest@stays.demo"
              autoComplete="username"
              required
            />
          </label>
          <label className="field">
            Password
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary" type="submit">
            Log in
          </button>
        </form>
        <div className="demo-guide demo-guide--auth">
          <h2>One demo flow (approval → pay)</h2>
          <p className="muted">
            <strong>Guest:</strong> <code>demo_guest</code> · <strong>Host:</strong> <code>demo_host</code> ·{' '}
            <strong>Password:</strong> <code>stays-demo</code>
          </p>
          <ol>
            <li>Guest: open home → demo listing → <em>Request to book</em></li>
            <li>Trips: status <code>pending_approval</code> (no Pay yet)</li>
            <li>Header switch → Host → Reservations → Approve</li>
            <li>Switch → Guest → Trips → <em>Pay (demo)</em></li>
          </ol>
        </div>
        <p style={{ marginTop: 16 }}>
          New to stays? <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
