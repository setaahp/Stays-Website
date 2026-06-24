import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, refresh } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [activity, setActivity] = useState<string>('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setPhone(user.phone ?? '');
    staysApi.myActivity().then((r) => {
      const lines = [
        ...r.data.recent_trips.map((t) => `Trip #${t.id} — ${t.status} (${t.check_in})`),
        ...r.data.recent_host_reservations.map((h) => `Host res #${h.id} — ${h.status}`),
      ];
      setActivity(lines.join('\n') || 'No recent activity');
    });
  }, [user]);

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">Log in</Link>
      </div>
    );
  }

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await staysApi.updateProfile({ full_name: fullName, phone });
      await refresh();
      setMessage('Profile saved');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed');
    }
  };

  const onVerify = async () => {
    await staysApi.verifyAccount();
    await refresh();
    setMessage('Demo verification applied');
  };

  return (
    <div className="container page">
      <h1>Profile & security</h1>
      <p className="muted">
        Email verified: {user.email_verified ? 'yes' : 'no'} · Phone verified:{' '}
        {user.phone_verified ? 'yes' : 'no'}
      </p>
      <button type="button" className="btn btn-outline" onClick={onVerify} style={{ marginBottom: 16 }}>
        Verify email/phone (demo)
      </button>
      <form onSubmit={onSave} className="form-stack" style={{ maxWidth: 480 }}>
        <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Display name" />
        <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" />
        <textarea className="input" rows={4} readOnly value={activity} placeholder="Activity log" />
        {message && <p className="muted">{message}</p>}
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary" type="submit">
          Save
        </button>
      </form>
    </div>
  );
}
