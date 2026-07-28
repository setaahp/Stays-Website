import { useEffect, useState } from 'react';
import { staysApi, type ListingReviewCategories, type ReviewEligibility } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';

const CATEGORY_KEYS: Array<keyof ListingReviewCategories> = [
  'cleanliness',
  'accuracy',
  'communication',
  'location',
  'check_in',
  'value',
];

function defaultCats(n = 5): ListingReviewCategories {
  return {
    cleanliness: n,
    accuracy: n,
    communication: n,
    location: n,
    check_in: n,
    value: n,
  };
}

type Props = {
  bookingId: number;
  onDone?: () => void;
};

/** Guest review of listing — completed stays only; editable within window. */
export function GuestReviewForm({ bookingId, onDone }: Props) {
  const { m } = useI18n();
  const [elig, setElig] = useState<ReviewEligibility | null>(null);
  const [rating, setRating] = useState(5);
  const [ratingHost, setRatingHost] = useState(5);
  const [categories, setCategories] = useState<ListingReviewCategories>(defaultCats());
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
        if (r.already_reviewed && !r.editable) setDone(true);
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

  const catLabel = (key: keyof ListingReviewCategories) => {
    const map = m.reviews.categories as Record<string, string>;
    return map[key] ?? key;
  };

  if (loading) return <p className="muted">…</p>;
  if (done && !(elig?.editable && elig.review_id)) {
    return <p className="muted">{m.trips.reviewThanks}</p>;
  }
  if (elig && !elig.eligible && !elig.editable) {
    if (elig.already_reviewed) return <p className="muted">{m.trips.reviewThanks}</p>;
    return <p className="muted">{m.reviews.onlyCompleted}</p>;
  }

  const editing = Boolean(elig?.editable && elig.review_id);

  return (
    <form
      className="zw-guest-review"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          if (editing && elig?.review_id) {
            await staysApi.updateReview(elig.review_id, {
              rating,
              rating_host: ratingHost,
              comment,
              categories,
            });
          } else {
            await staysApi.review({
              booking_id: bookingId,
              rating,
              rating_host: ratingHost,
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
      {editing && (
        <p className="muted zw-guest-review__window">
          {m.reviews.editWindowHint}
          {elig?.editable_until ? ` · ${new Date(elig.editable_until).toLocaleString()}` : ''}
        </p>
      )}

      <div className="zw-guest-review__row">
        <label>
          {m.trips.reviewListing}
          <select value={rating} onChange={(e) => setRating(Number(e.target.value))} disabled={busy}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          {m.trips.reviewHost}
          <select
            value={ratingHost}
            onChange={(e) => setRatingHost(Number(e.target.value))}
            disabled={busy}
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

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
        {editing ? m.reviews.saveEdit : m.trips.reviewSubmit}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
