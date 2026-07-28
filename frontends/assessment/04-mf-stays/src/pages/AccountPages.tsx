import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Languages, UserRound } from 'lucide-react';
import { staysApi, type NotificationPrefs } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';

const SETTINGS_KEY = 'sabat_account_settings';

type Prefs = { email: boolean; sms: boolean; in_app: boolean };

function loadLocalPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return {
      email: raw.emailNotify !== false,
      sms: raw.smsNotify === true,
      in_app: raw.marketing !== false && raw.inAppNotify !== false,
    };
  } catch {
    return { email: true, sms: false, in_app: true };
  }
}

function fromUser(prefs?: NotificationPrefs): Prefs {
  if (prefs) return prefs;
  return loadLocalPrefs();
}

/** Airbnb Account settings */
export function AccountSettingsPage() {
  const { user, refresh } = useAuth();
  const { m } = useI18n();
  const [prefs, setPrefs] = useState<Prefs>(loadLocalPrefs);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    staysApi
      .me()
      .then((r) => setPrefs(fromUser(r.user.notification_prefs)))
      .catch(() => setPrefs(loadLocalPrefs()));
  }, [user]);

  if (!user) {
    return (
      <div className="container page zw-settings-page">
        <h1>{m.settings.title}</h1>
        <Link to="/login">{m.nav.login}</Link>
      </div>
    );
  }

  async function save() {
    setError(null);
    try {
      await staysApi.updateProfile({ notification_prefs: prefs });
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          emailNotify: prefs.email,
          smsNotify: prefs.sms,
          inAppNotify: prefs.in_app,
        }),
      );
      await refresh();
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          emailNotify: prefs.email,
          smsNotify: prefs.sms,
          inAppNotify: prefs.in_app,
        }),
      );
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const rows = [
    { key: 'email' as const, label: m.settings.emailNotify, hint: m.settings.emailHint },
    { key: 'sms' as const, label: m.settings.smsNotify, hint: m.settings.smsHint },
    { key: 'in_app' as const, label: m.settings.inAppNotify, hint: m.settings.inAppHint },
  ];

  return (
    <div className="container page zw-settings-page">
      <header className="zw-settings-page__hero">
        <div className="zw-account-icon" aria-hidden>
          <BellRing size={24} strokeWidth={1.75} />
        </div>
        <h1>{m.settings.title}</h1>
        <p className="muted">{m.settings.subtitle}</p>
      </header>

      <section className="zw-settings-card">
        <div className="zw-settings-card__head">
          <h2>{m.settings.notifyTitle}</h2>
          <p className="muted">{m.settings.notifyHint}</p>
        </div>
        <div className="zw-settings">
          {rows.map((row) => (
            <label key={row.key} className="zw-settings__toggle">
              <span className="zw-settings__toggle-text">
                <strong>{row.label}</strong>
                <span className="muted">{row.hint}</span>
              </span>
              <input
                type="checkbox"
                checked={prefs[row.key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [row.key]: e.target.checked }))}
              />
              <span className="zw-settings__switch" aria-hidden />
            </label>
          ))}
          <button type="button" className="btn btn-primary zw-settings__save" onClick={() => void save()}>
            {saved ? m.settings.saved : m.settings.save}
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      </section>

      <section className="zw-settings-card zw-settings-card--links">
        <h2>{m.settings.linksTitle}</h2>
        <div className="zw-settings-links">
          <Link to="/account/languages" className="zw-settings-link">
            <Languages size={18} strokeWidth={1.75} aria-hidden />
            <span>{m.lang.title}</span>
          </Link>
          <Link to="/profile" className="zw-settings-link">
            <UserRound size={18} strokeWidth={1.75} aria-hidden />
            <span>{m.nav.profile}</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
