import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { useToast } from './Toast';

type Props = {
  listingId: number;
  hostId: number;
};

/**
 * Inquiry before booking — messages the host via existing messaging API.
 * Does not create a reservation (separate from booking request + message_to_host).
 */
export function ListingInquiry({ listingId, hostId }: Props) {
  const { user } = useAuth();
  const { m } = useI18n();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return (
      <p className="zw-detail__host-cta" id="inquiry">
        <Link className="btn btn-outline btn-sm" to={`/login?next=${encodeURIComponent(`/listing/${listingId}#inquiry`)}`}>
          {m.inquiry.loginToAsk}
        </Link>
      </p>
    );
  }

  if (user.id === hostId) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await staysApi.sendMessage(listingId, body.trim());
      showToast(m.inquiry.sent, 'success');
      setBody('');
      setOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : m.inquiry.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="zw-listing-inquiry" id="inquiry">
      {!open ? (
        <p className="zw-detail__host-cta">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>
            {m.inquiry.askHost}
          </button>
          <Link className="btn btn-ghost btn-sm" to={`/messages?listing=${listingId}`}>
            {m.inquiry.openInbox}
          </Link>
        </p>
      ) : (
        <form className="zw-listing-inquiry__form" onSubmit={(e) => void onSubmit(e)}>
          <h3 className="zw-listing-inquiry__title">{m.inquiry.title}</h3>
          <p className="muted">{m.inquiry.hint}</p>
          <textarea
            className="input"
            rows={3}
            maxLength={1000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={m.inquiry.placeholder}
            aria-label={m.inquiry.placeholder}
          />
          {error && <p className="error">{error}</p>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !body.trim()}>
              {busy ? m.inquiry.sending : m.inquiry.send}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
            >
              {m.hostDash.cancel}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
