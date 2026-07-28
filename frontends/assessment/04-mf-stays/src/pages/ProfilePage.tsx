import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { VerificationBadges } from '../components/VerificationBadges';
import { formatJalaliShort } from '../utils/jalaali';

type ActivityItem = { kind: 'trip' | 'host'; text: string };

export function ProfilePage() {
  const { user, refresh } = useAuth();
  const { m, t } = useI18n();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setPhone(user.phone ?? '');
    const statusMap = m.profile.status as Record<string, string>;
    const label = (status: string) => statusMap[status] ?? status;
    staysApi.myActivity().then((r) => {
      const items: ActivityItem[] = [
        ...r.data.recent_trips.map((trip) => ({
          kind: 'trip' as const,
          text: t(m.profile.tripLine, {
            id: String(trip.id),
            status: label(trip.status),
            date: formatJalaliShort(trip.check_in),
          }),
        })),
        ...r.data.recent_host_reservations.map((h) => ({
          kind: 'host' as const,
          text: t(m.profile.hostResLine, {
            id: String(h.id),
            status: label(h.status),
          }),
        })),
      ];
      setActivity(items);
    });
  }, [user, m, t]);

  if (!user) {
    return (
      <div className="container page zw-profile">
        <div className="zw-profile__empty">
          <h1>{m.profile.title}</h1>
          <p className="muted">{m.profile.loginPrompt}</p>
          <Link to="/login" className="btn btn-primary">
            {m.nav.login}
          </Link>
        </div>
      </div>
    );
  }

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await staysApi.updateProfile({ full_name: fullName, phone });
      await refresh();
      setMessage(m.profile.saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : m.profile.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const onVerify = async (channel: 'email' | 'phone' | 'identity') => {
    setError(null);
    setMessage(null);
    setVerifying(channel);
    try {
      await staysApi.verifyAccount({ channel });
      await refresh();
      setMessage(
        channel === 'identity'
          ? m.profile.verifyIdentityDone
          : channel === 'email'
            ? m.profile.verifyEmailDone
            : m.profile.verifyPhoneDone,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : m.profile.saveFailed);
    } finally {
      setVerifying(null);
    }
  };

  const initial = (user.full_name || user.email || '?').charAt(0);

  return (
    <div className="container page zw-profile">
      <header className="zw-profile__header">
        <h1>{m.profile.title}</h1>
        <p className="muted">{m.profile.subtitle}</p>
      </header>

      <section className="zw-profile__hero">
        <div className="zw-profile__avatar" aria-hidden>
          {user.avatar_url ? <img src={user.avatar_url} alt="" /> : <span>{initial}</span>}
        </div>
        <div className="zw-profile__hero-meta">
          <h2 className="zw-profile__name">{user.full_name}</h2>
          <p className="zw-profile__email">{user.email}</p>
          <div className="zw-profile__chips">
            <span className="zw-profile__chip">{user.is_host ? m.profile.roleHost : m.profile.roleGuest}</span>
          </div>
          <VerificationBadges subject={user} showIdentity={user.is_host} />
        </div>
      </section>

      <div className="zw-profile__grid">
        <form className="zw-profile__card" onSubmit={onSave}>
          <h3 className="zw-profile__card-title">{m.profile.formTitle}</h3>

          <label className="zw-profile__field">
            <span>{m.profile.displayName}</span>
            <input
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
            />
          </label>

          <label className="zw-profile__field">
            <span>{m.profile.phone}</span>
            <input
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              inputMode="tel"
              dir="ltr"
            />
          </label>

          <label className="zw-profile__field">
            <span>{m.profile.email}</span>
            <input className="input" value={user.email} readOnly disabled />
          </label>

          <div className="zw-profile__actions">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? '…' : m.profile.save}
            </button>
          </div>

          <div className="zw-profile__verify">
            <h4 className="zw-profile__verify-title">{m.profile.verifyTitle}</h4>
            <p className="muted zw-profile__verify-hint">{m.profile.verifyHint}</p>
            <div className="zw-profile__verify-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={Boolean(user.email_verified) || verifying !== null}
                onClick={() => void onVerify('email')}
              >
                {verifying === 'email' ? '…' : user.email_verified ? m.profile.emailVerified : m.profile.verifyEmail}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={Boolean(user.phone_verified) || verifying !== null || !phone.trim()}
                onClick={() => void onVerify('phone')}
              >
                {verifying === 'phone' ? '…' : user.phone_verified ? m.profile.phoneVerified : m.profile.verifyPhone}
              </button>
              {user.is_host && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={Boolean(user.identity_verified) || verifying !== null}
                  onClick={() => void onVerify('identity')}
                >
                  {verifying === 'identity'
                    ? '…'
                    : user.identity_verified
                      ? m.profile.identityVerified
                      : m.profile.verifyIdentity}
                </button>
              )}
            </div>
          </div>

          {message && (
            <p className="zw-profile__toast" role="status">
              {message}
            </p>
          )}
          {error && <p className="error">{error}</p>}
        </form>

        <aside className="zw-profile__card zw-profile__card--side">
          <h3 className="zw-profile__card-title">{m.profile.activityTitle}</h3>
          {activity.length === 0 ? (
            <p className="muted">{m.profile.activityEmpty}</p>
          ) : (
            <ul className="zw-profile__activity">
              {activity.map((item, i) => (
                <li key={`${item.kind}-${i}`} className={`zw-profile__activity-item is-${item.kind}`}>
                  {item.text}
                </li>
              ))}
            </ul>
          )}
          <p className="zw-profile__hint muted">{m.profile.securityHint}</p>
          <Link to="/account/settings" className="zw-profile__settings-link">
            {m.profile.goSettings}
          </Link>
        </aside>
      </div>
    </div>
  );
}
