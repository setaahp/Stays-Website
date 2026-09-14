import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import {
  formatIranShebaInput,
  maskIranSheba,
  validateIranSheba,
} from '../lib/iranSheba';

function shabaStatusLabel(
  status: string | null | undefined,
  m: ReturnType<typeof useI18n>['m'],
): string {
  switch (status) {
    case 'verified':
      return m.settings.shabaStatusVerified;
    case 'pending':
      return m.settings.shabaStatusPending;
    case 'rejected':
      return m.settings.shabaStatusRejected;
    default:
      return m.settings.shabaStatusNotSubmitted;
  }
}

export function HostPayoutSettingsSection() {
  const { user, refresh } = useAuth();
  const { m } = useI18n();
  const [sheba, setSheba] = useState('IR');
  const [ownerName, setOwnerName] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setSheba(user.shaba_number ? formatIranShebaInput(user.shaba_number) : 'IR');
    setOwnerName(user.shaba_owner_name?.trim() ?? '');
  }, [user]);

  const maskedCurrent = useMemo(() => maskIranSheba(user?.shaba_number), [user?.shaba_number]);

  const shebaValid = validateIranSheba(sheba);
  const ownerValid = ownerName.trim().length >= 2;
  const canSave = shebaValid && ownerValid && !busy;

  if (!user) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await staysApi.updatePayoutProfile({
        shaba_number: formatIranShebaInput(sheba),
        shaba_owner_name: ownerName.trim(),
      });
      await refresh();
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2 className="zw-acct-settings-panel__title">{m.settings.payoutTitle}</h2>
      <p className="muted zw-acct-settings-panel__lead">{m.settings.payoutSubtitle}</p>

      {!user.is_host ? (
        <p className="muted">{m.settings.payoutHostOnlyHint}</p>
      ) : null}

      {maskedCurrent ? (
        <div className="zw-payout-profile__current">
          <span className="zw-payout-profile__current-label">{m.settings.shabaCurrent}</span>
          <strong dir="ltr" className="zw-payout-profile__current-value">
            {maskedCurrent}
          </strong>
          <span className="zw-payout-profile__status">{shabaStatusLabel(user.shaba_verification_status, m)}</span>
        </div>
      ) : null}

      <form className="zw-payout-profile__form" onSubmit={(e) => void onSubmit(e)} noValidate>
        <label className="field">
          <span>{m.settings.shabaNumber}</span>
          <input
            className="input"
            type="text"
            dir="ltr"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            value={sheba}
            placeholder="IRxxxxxxxxxxxxxxxxxxxxxxxx"
            aria-invalid={sheba.length > 2 && !shebaValid}
            onChange={(e) => setSheba(formatIranShebaInput(e.target.value))}
          />
          <span className="muted zw-payout-profile__hint">{m.settings.shabaFormatHint}</span>
          {sheba.length > 2 && !shebaValid ? (
            <span className="error">{m.settings.shabaInvalid}</span>
          ) : null}
        </label>

        <label className="field">
          <span>{m.settings.shabaOwnerName}</span>
          <input
            className="input"
            type="text"
            value={ownerName}
            autoComplete="name"
            onChange={(e) => setOwnerName(e.target.value)}
            aria-invalid={ownerName.length > 0 && !ownerValid}
          />
          {ownerName.length > 0 && !ownerValid ? (
            <span className="error">{m.settings.shabaOwnerInvalid}</span>
          ) : null}
        </label>

        <div className="zw-payout-profile__actions">
          <button type="submit" className="btn btn-primary" disabled={!canSave}>
            {busy ? m.settings.payoutSaving : saved ? m.settings.saved : m.settings.payoutSave}
          </button>
          {user.is_host ? (
            <Link to="/host/earnings" className="btn btn-outline">
              {m.settings.payoutEarningsLink}
            </Link>
          ) : null}
        </div>

        {error ? <p className="error">{error}</p> : null}
        {saved && !error ? <p className="muted">{m.settings.payoutSaved}</p> : null}
      </form>
    </>
  );
}
