import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { staysApi, type NotificationPrefs } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { FieldEditModal } from '../components/FieldEditModal';
import { DetailModal } from '../components/detail/DetailModal';
import { LanguagesPanel } from '../components/LanguagesPanel';
import { isDemoChromeEnabled } from '../config/launchScope';
import { validatePassword } from '../lib/passwordPolicy';

const SETTINGS_KEY = 'sabat_account_settings';

type Prefs = { email: boolean; sms: boolean; in_app: boolean };
type PersonalField =
  | 'legal_name'
  | 'preferred_first_name'
  | 'email'
  | 'phone'
  | 'identity'
  | 'residential_address'
  | 'mailing_address'
  | 'emergency_contact';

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

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length === 1) return `${local}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

function formatEmergency(name?: string | null, phone?: string | null): string | null {
  const parts = [name?.trim(), phone?.trim()].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

type SettingsRowProps = {
  label: string;
  value: string | null | undefined;
  notProvidedLabel: string;
  hint?: string;
  actionLabel: string;
  onAction: () => void;
};

function SettingsRow({ label, value, notProvidedLabel, hint, actionLabel, onAction }: SettingsRowProps) {
  return (
    <div className="zw-acct-settings-row">
      <div className="zw-acct-settings-row__main">
        <span className="zw-acct-settings-row__label">{label}</span>
        <span className={`zw-acct-settings-row__value${value ? '' : ' is-empty'}`}>
          {value || notProvidedLabel}
        </span>
        {hint ? <span className="zw-acct-settings-row__hint muted">{hint}</span> : null}
      </div>
      <button type="button" className="zw-acct-settings-row__action" onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  );
}

/** Shell: sidebar + Done + outlet */
export function AccountSettingsLayout() {
  const { user, loading } = useAuth();
  const { m } = useI18n();
  const nav = useNavigate();

  if (loading) {
    return (
      <div className="container page zw-acct-settings">
        <p className="muted">…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container page zw-acct-settings">
        <h1>{m.settings.title}</h1>
        <Link to="/login">{m.nav.login}</Link>
      </div>
    );
  }

  const navItems = [
    { to: '/account-settings/personal-info', label: m.settings.navPersonal },
    { to: '/account-settings/login-security', label: m.settings.navLoginSecurity },
    { to: '/account-settings/privacy', label: m.settings.navPrivacy },
    { to: '/account-settings/languages', label: m.settings.navLanguages },
    { to: '/account-settings/notifications', label: m.settings.navNotifications },
    { to: '/account-settings/payments', label: m.settings.navPayments, badge: m.settings.badgeNew },
  ];

  const onDone = () => {
    if (window.history.length > 1) nav(-1);
    else nav('/profile');
  };

  return (
    <div className="container page zw-acct-settings">
      <header className="zw-acct-settings__top">
        <h1 className="zw-acct-settings__title">{m.settings.title}</h1>
        <button type="button" className="btn btn-ghost zw-acct-settings__done" onClick={onDone}>
          {m.settings.done}
        </button>
      </header>

      <div className="zw-acct-settings__layout">
        <nav className="zw-acct-settings__nav" aria-label={m.settings.title}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `zw-acct-settings__nav-link${isActive ? ' is-active' : ''}`
              }
            >
              <span>{item.label}</span>
              {item.badge ? <span className="zw-acct-settings__badge">{item.badge}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="zw-acct-settings__content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export function PersonalInformationSection() {
  const { user, refresh } = useAuth();
  const { m } = useI18n();
  const [activeField, setActiveField] = useState<PersonalField | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  const modalInitialValues = useMemo((): Record<string, string> => {
    if (!user) return {};
    switch (activeField) {
      case 'legal_name':
        return { full_name: user.full_name };
      case 'preferred_first_name':
        return { preferred_first_name: user.preferred_first_name ?? '' };
      case 'residential_address':
        return { residential_address: user.residential_address ?? '' };
      case 'mailing_address':
        return { mailing_address: user.mailing_address ?? '' };
      case 'emergency_contact':
        return {
          emergency_contact_name: user.emergency_contact_name ?? '',
          emergency_contact_phone: user.emergency_contact_phone ?? '',
        };
      default:
        return {};
    }
  }, [activeField, user]);

  if (!user) return null;

  const closeModal = () => {
    setActiveField(null);
    setError(null);
    setOtpSent(false);
    setOtpCode('');
  };

  useEffect(() => {
    if (activeField === 'phone' && user) {
      setPhoneInput(user.phone ?? '');
      setOtpSent(false);
      setOtpCode('');
    }
  }, [activeField, user]);

  async function saveProfile(body: Parameters<typeof staysApi.updateProfile>[0]) {
    setBusy(true);
    setError(null);
    try {
      await staysApi.updateProfile(body);
      await refresh();
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function startIdentity() {
    if (!isDemoChromeEnabled()) return;
    setBusy(true);
    setError(null);
    try {
      await staysApi.verifyIdentityDemo();
      await refresh();
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function sendPhoneOtp() {
    if (!phoneInput.trim()) {
      setError(m.checkout.phoneRequired);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await staysApi.sendPhoneOtp({ phone: phoneInput.trim() });
      setOtpSent(true);
      setOtpCode('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmPhoneOtp() {
    if (!phoneInput.trim()) {
      setError(m.checkout.phoneRequired);
      return;
    }
    if (!otpCode.trim()) {
      setError(m.checkout.otpLabel);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await staysApi.verifyPhoneOtp({ phone: phoneInput.trim(), code: otpCode.trim() });
      await refresh();
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function verifyEmail() {
    setBusy(true);
    setError(null);
    try {
      await staysApi.resendVerificationEmail();
      await refresh();
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const identityValue = user.identity_verified ? m.settings.identityVerified : m.settings.identityNotStarted;
  const emergencyValue = formatEmergency(user.emergency_contact_name, user.emergency_contact_phone);

  const modalConfig = (() => {
    switch (activeField) {
      case 'legal_name':
        return {
          title: m.settings.legalName,
          fields: [{ key: 'full_name', label: m.settings.legalName }],
          onSave: (values: Record<string, string>) =>
            saveProfile({ full_name: values.full_name.trim() }),
        };
      case 'preferred_first_name':
        return {
          title: m.settings.preferredFirstName,
          fields: [{ key: 'preferred_first_name', label: m.settings.preferredFirstName }],
          onSave: (values: Record<string, string>) =>
            saveProfile({ preferred_first_name: values.preferred_first_name.trim() || null }),
        };
      case 'residential_address':
        return {
          title: m.settings.residentialAddress,
          fields: [{ key: 'residential_address', label: m.settings.residentialAddress, type: 'textarea' as const }],
          onSave: (values: Record<string, string>) =>
            saveProfile({ residential_address: values.residential_address.trim() || null }),
        };
      case 'mailing_address':
        return {
          title: m.settings.mailingAddress,
          fields: [{ key: 'mailing_address', label: m.settings.mailingAddress, type: 'textarea' as const }],
          onSave: (values: Record<string, string>) =>
            saveProfile({ mailing_address: values.mailing_address.trim() || null }),
        };
      case 'emergency_contact':
        return {
          title: m.settings.emergencyContact,
          fields: [
            { key: 'emergency_contact_name', label: m.settings.emergencyContactName },
            { key: 'emergency_contact_phone', label: m.profile.phone, type: 'tel' as const, dir: 'ltr' as const },
          ],
          onSave: (values: Record<string, string>) =>
            saveProfile({
              emergency_contact_name: values.emergency_contact_name.trim() || null,
              emergency_contact_phone: values.emergency_contact_phone.trim() || null,
            }),
        };
      default:
        return null;
    }
  })();

  return (
    <>
      <h2 className="zw-acct-settings-panel__title">{m.settings.personalTitle}</h2>
      <div className="zw-acct-settings-rows">
        <SettingsRow
          label={m.settings.legalName}
          value={user.full_name}
          notProvidedLabel={m.settings.notProvided}
          actionLabel={m.settings.actionEdit}
          onAction={() => setActiveField('legal_name')}
        />
        <SettingsRow
          label={m.settings.preferredFirstName}
          value={user.preferred_first_name}
          notProvidedLabel={m.settings.notProvided}
          actionLabel={user.preferred_first_name ? m.settings.actionEdit : m.settings.actionAdd}
          onAction={() => setActiveField('preferred_first_name')}
        />
        <SettingsRow
          label={m.settings.emailAddress}
          value={maskEmail(user.email)}
          notProvidedLabel={m.settings.notProvided}
          actionLabel={m.settings.actionEdit}
          onAction={() => setActiveField('email')}
        />
        <SettingsRow
          label={m.settings.phoneNumbers}
          value={
            user.phone
              ? `${user.phone}${user.phone_verified ? ` · ${m.profile.phoneVerified}` : ` · ${m.profile.phoneUnverified}`}`
              : null
          }
          notProvidedLabel={m.settings.notProvided}
          hint={!user.phone ? m.settings.phoneHint : undefined}
          actionLabel={user.phone_verified ? m.settings.actionEdit : m.settings.actionAdd}
          onAction={() => setActiveField('phone')}
        />
        <SettingsRow
          label={m.settings.identityVerification}
          value={identityValue}
          notProvidedLabel={m.settings.identityNotStarted}
          actionLabel={user.identity_verified ? m.settings.actionEdit : m.settings.actionStart}
          onAction={() => setActiveField('identity')}
        />
        <SettingsRow
          label={m.settings.residentialAddress}
          value={user.residential_address}
          notProvidedLabel={m.settings.notProvided}
          actionLabel={user.residential_address ? m.settings.actionEdit : m.settings.actionAdd}
          onAction={() => setActiveField('residential_address')}
        />
        <SettingsRow
          label={m.settings.mailingAddress}
          value={user.mailing_address}
          notProvidedLabel={m.settings.notProvided}
          actionLabel={user.mailing_address ? m.settings.actionEdit : m.settings.actionAdd}
          onAction={() => setActiveField('mailing_address')}
        />
        <SettingsRow
          label={m.settings.emergencyContact}
          value={emergencyValue}
          notProvidedLabel={m.settings.notProvided}
          actionLabel={emergencyValue ? m.settings.actionEdit : m.settings.actionAdd}
          onAction={() => setActiveField('emergency_contact')}
        />
      </div>

      {modalConfig ? (
        <FieldEditModal
          open
          title={modalConfig.title}
          onClose={closeModal}
          hint={'hint' in modalConfig && typeof modalConfig.hint === 'string' ? modalConfig.hint : undefined}
          fields={modalConfig.fields}
          initialValues={modalInitialValues}
          onSave={modalConfig.onSave}
          busy={busy}
          error={error}
        />
      ) : null}

      <FieldEditModal
        open={activeField === 'email'}
        title={m.settings.emailAddress}
        onClose={closeModal}
        initialValues={{}}
        hideSave
        error={error}
      >
        <p className="muted">{maskEmail(user.email)}</p>
        {!user.email_verified ? (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void verifyEmail()}>
            {m.profile.verifyEmail}
          </button>
        ) : (
          <p className="muted">{m.profile.emailVerified}</p>
        )}
      </FieldEditModal>

      <FieldEditModal
        open={activeField === 'phone'}
        title={m.settings.phoneNumbers}
        onClose={closeModal}
        initialValues={{}}
        hideSave
        error={error}
      >
        <p className="muted">{m.checkout.phonePrompt}</p>
        <label>
          <span>{m.checkout.phoneLabel}</span>
          <input
            className="input"
            type="tel"
            dir="ltr"
            value={phoneInput}
            disabled={otpSent}
            onChange={(e) => setPhoneInput(e.target.value)}
          />
        </label>
        {otpSent ? (
          <>
            <p className="muted">{m.checkout.otpSentHint}</p>
            <label>
              <span>{m.checkout.otpLabel}</span>
              <input
                className="input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                dir="ltr"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </label>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void confirmPhoneOtp()}>
              {m.checkout.verifyOtp}
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void sendPhoneOtp()}>
            {m.checkout.sendOtpCode}
          </button>
        )}
        {user.phone_verified ? <p className="muted">{m.profile.phoneVerified}</p> : null}
      </FieldEditModal>

      <FieldEditModal
        open={activeField === 'identity'}
        title={m.settings.identityVerification}
        onClose={closeModal}
        initialValues={{}}
        hideSave
        error={error}
      >
        <p className="muted">{identityValue}</p>
        {!user.identity_verified && isDemoChromeEnabled() ? (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void startIdentity()}>
            {m.profile.verifyIdentity}
          </button>
        ) : null}
        {!user.identity_verified && !isDemoChromeEnabled() ? (
          <p className="muted">{m.settings.identityComingSoon}</p>
        ) : null}
      </FieldEditModal>
    </>
  );
}

export function LoginSecuritySection() {
  const { user, logout } = useAuth();
  const { m } = useI18n();
  const nav = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivateConfirm, setDeactivateConfirm] = useState('');
  const [deactivateBusy, setDeactivateBusy] = useState(false);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);

  if (!user) return null;

  async function updatePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordBusy(true);
    setPasswordError(null);
    setPasswordMsg(null);
    const passwordCheck = validatePassword(newPassword, {
      tooShort: m.settings.passwordTooShort,
      tooLong: m.settings.passwordTooLong,
      needsLetter: m.settings.passwordNeedsLetter,
      needsDigit: m.settings.passwordNeedsDigit,
    });
    if (passwordCheck.ok === false) {
      setPasswordError(passwordCheck.message);
      setPasswordBusy(false);
      return;
    }
    try {
      await staysApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg(m.settings.passwordUpdated);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : String(err));
    } finally {
      setPasswordBusy(false);
    }
  }

  async function deactivate() {
    setDeactivateBusy(true);
    setDeactivateError(null);
    try {
      await staysApi.deactivateAccount({ confirmation: deactivateConfirm.trim() });
      logout();
      nav('/login', { replace: true, state: { deactivated: true } });
    } catch (err) {
      setDeactivateError(err instanceof Error ? err.message : String(err));
    } finally {
      setDeactivateBusy(false);
    }
  }

  return (
    <>
      <h2 className="zw-acct-settings-panel__title">{m.settings.loginSecurityTitle}</h2>

      <section className="zw-acct-settings-block">
        <h3 className="zw-acct-settings-block__title">{m.settings.passwordTitle}</h3>
        <p className="muted zw-acct-settings-panel__lead">{m.settings.passwordHint}</p>
        <p className="muted zw-acct-settings-panel__lead">{m.settings.passwordPolicyHint}</p>
        <form className="zw-acct-settings-form" onSubmit={(e) => void updatePassword(e)}>
          <label className="field">
            {m.settings.currentPassword}
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </label>
          <label className="field">
            {m.settings.newPassword}
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          <label className="field">
            {m.settings.confirmPassword}
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={passwordBusy}>
            {m.settings.updatePassword}
          </button>
          {passwordMsg ? <p className="muted">{passwordMsg}</p> : null}
          {passwordError ? <p className="error">{passwordError}</p> : null}
        </form>
      </section>

      <section className="zw-acct-settings-block">
        <h3 className="zw-acct-settings-block__title">{m.settings.logoutTitle}</h3>
        <p className="muted zw-acct-settings-panel__lead">{m.settings.logoutHint}</p>
        <button type="button" className="btn btn-outline" onClick={() => logout()}>
          {m.settings.logoutAction}
        </button>
      </section>

      <section className="zw-acct-settings-block zw-acct-settings-block--danger">
        <h3 className="zw-acct-settings-block__title">{m.settings.deactivateTitle}</h3>
        <p className="muted zw-acct-settings-panel__lead">{m.settings.deactivateHint}</p>
        <button type="button" className="btn btn-outline" onClick={() => setDeactivateOpen(true)}>
          {m.settings.deactivateAction}
        </button>
      </section>

      <DetailModal open={deactivateOpen} title={m.settings.deactivateTitle} onClose={() => setDeactivateOpen(false)}>
        <p className="muted">{m.settings.deactivateHint}</p>
        <label className="field">
          {m.settings.deactivateConfirmLabel}
          <input
            className="input"
            type="email"
            dir="ltr"
            placeholder={m.settings.deactivateConfirmPlaceholder}
            value={deactivateConfirm}
            onChange={(e) => setDeactivateConfirm(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn btn-primary"
          disabled={deactivateBusy || !deactivateConfirm.trim()}
          onClick={() => void deactivate()}
        >
          {m.settings.deactivateAction}
        </button>
        {deactivateError ? <p className="error">{deactivateError}</p> : null}
      </DetailModal>
    </>
  );
}

export function PrivacySection() {
  const { user, refresh } = useAuth();
  const { m } = useI18n();
  const [showReadReceipts, setShowReadReceipts] = useState(true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setShowReadReceipts(user.show_read_receipts !== false);
  }, [user]);

  if (!user) return null;

  async function save(next: boolean) {
    setError(null);
    setShowReadReceipts(next);
    try {
      await staysApi.updateProfile({ show_read_receipts: next });
      await refresh();
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setShowReadReceipts(!next);
    }
  }

  return (
    <>
      <h2 className="zw-acct-settings-panel__title">{m.settings.privacyTitle}</h2>
      <div className="zw-settings">
        <label className="zw-settings__toggle">
          <span className="zw-settings__toggle-text">
            <strong>{m.settings.readReceiptsLabel}</strong>
            <span className="muted">{m.settings.readReceiptsHint}</span>
          </span>
          <input
            type="checkbox"
            checked={showReadReceipts}
            onChange={(e) => void save(e.target.checked)}
          />
          <span className="zw-settings__switch" aria-hidden />
        </label>
        {saved ? <p className="muted">{m.settings.saved}</p> : null}
        {error ? <p className="error">{error}</p> : null}
      </div>
    </>
  );
}

export function AccountNotificationsSection() {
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

  if (!user) return null;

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
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const rows = [
    { key: 'email' as const, label: m.settings.emailNotify, hint: m.settings.emailHint },
    { key: 'sms' as const, label: m.settings.smsNotify, hint: m.settings.smsHint },
    { key: 'in_app' as const, label: m.settings.inAppNotify, hint: m.settings.inAppHint },
  ];

  return (
    <>
      <h2 className="zw-acct-settings-panel__title">{m.settings.navNotifications}</h2>
      <p className="muted zw-acct-settings-panel__lead">{m.settings.notifyHint}</p>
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
    </>
  );
}

export function AccountLanguagesSection() {
  const { m } = useI18n();
  return (
    <>
      <h2 className="zw-acct-settings-panel__title">{m.settings.navLanguages}</h2>
      <LanguagesPanel embedded />
    </>
  );
}

type SettingsSectionKey = 'navPayments';

export function AccountSettingsPlaceholder({ section }: { section: SettingsSectionKey }) {
  const { m } = useI18n();
  return (
    <>
      <h2 className="zw-acct-settings-panel__title">{m.settings[section]}</h2>
      <p className="muted">{m.settings.comingSoon}</p>
    </>
  );
}

/** @deprecated Use AccountSettingsLayout routes */
export function AccountSettingsPage() {
  return <PersonalInformationSection />;
}
