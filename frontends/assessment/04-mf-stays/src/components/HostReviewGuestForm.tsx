import { useEffect, useState } from 'react';
import { staysApi, type GuestReviewCategories, type ReviewEligibility } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';

const CATEGORY_KEYS: Array<keyof GuestReviewCategories> = [
  'cleanliness',
  'communication',
  'respect_house_rules',
];

function defaultCats(n = 5): GuestReviewCategories {
  return {
    cleanliness: n,
    communication: n,
    respect_house_rules: n,
  };
}

type Props = {
  bookingId: number;
  onDone?: () => void;
};

/** Host reviews guest after a completed stay. */
export function HostReviewGuestForm({ bookingId, onDone }: Props) {
  const { m } = useI18n();
  const [elig, setElig] = useState<ReviewEligibility | null>(null);
  const [rating, setRating] = useState(5);
  const [categories, setCategories] = useState<GuestReviewCategories>(defaultCats());
  const [comment, setComment] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    staysApi
      .reviewEligibility(bookingId)
      .then((r) => {
        if (cancelled) return;
        setElig(r);
        if (r.host_already_reviewed && !r.host_editable) setDone(true);
      })
      .catch(() => {
        if (!cancelled) setElig(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookingId]);

  const catLabel = (key: keyof GuestReviewCategories) => {
    const map = m.reviews.guestCategories as Record<string, string>;
    return map[key] ?? key;
  };

  if (loading) return <p className="muted">…</p>;
  if (done && !(elig?.host_editable && elig.guest_review_id)) {
    return <p className="muted">{m.reviews.hostThanks}</p>;
  }
  if (elig && !elig.host_eligible && !elig.host_editable) {
    if (elig.host_already_reviewed) return <p className="muted">{m.reviews.hostThanks}</p>;
    return <p className="muted">{m.reviews.onlyCompleted}</p>;
  }

  const editing = Boolean(elig?.host_editable && elig.guest_review_id);

  return (
    <form
      className="zw-guest-review"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          if (editing && elig?.guest_review_id) {
            await staysApi.updateGuestReview(elig.guest_review_id, {
              rating,
              comment,
              categories,
            });
          } else {
            await staysApi.reviewGuest({
              booking_id: bookingId,
              rating,
              comment,
              categories,
            });
          }
          setDone(true);
          onDone?.();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'خطا');
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3 className="zw-guest-review__title">{m.reviews.hostReviewTitle}</h3>
      {editing && (
        <p className="muted zw-guest-review__window">
          {m.reviews.editWindowHint}
          {elig?.host_editable_until
            ? ` · ${new Date(elig.host_editable_until).toLocaleString()}`
            : ''}
        </p>
      )}

      <label>
        {m.reviews.guestOverall}
        <select value={rating} onChange={(e) => setRating(Number(e.target.value))} disabled={busy}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="zw-guest-review__cats" disabled={busy}>
        <legend>{m.reviews.categoryTitle}</legend>
        <div className="zw-guest-review__cat-grid">
          {CATEGORY_KEYS.map((key) => (
            <label key={key}>
              {catLabel(key)}
              <select
                value={categories[key]}
                onChange={(e) =>
                  setCategories((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                }
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </fieldset>

      <textarea
        className="input"
        rows={3}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder={m.trips.reviewComment}
        disabled={busy}
      />
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {editing ? m.reviews.saveEdit : m.reviews.hostSubmit}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
