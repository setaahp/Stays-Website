import { useEffect, useRef, useState, type ReactNode } from 'react';
import { staysApi, type GuestReviewCategories, type ReviewEligibility } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';

const CATEGORY_KEYS: Array<keyof GuestReviewCategories> = [
  'cleanliness',
  'communication',
  'respect_house_rules',
];

function defaultCats(n = 0): GuestReviewCategories {
  return {
    cleanliness: n,
    communication: n,
    respect_house_rules: n,
  };
}

function StarPicker({
  value,
  onChange,
  disabled,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div className="zw-guest-review__stars" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`zw-guest-review__star${value >= n ? ' is-on' : ''}`}
          aria-label={`${n}`}
          aria-pressed={value >= n}
          disabled={disabled}
          onClick={() => onChange(n)}
        >
          ★
        </button>
      ))}
    </div>
  );
}

type Props = {
  bookingId: number;
  onDone?: () => void;
  /** Scroll form into view on mount (e.g. from notification deep link). */
  autoFocus?: boolean;
};

/** Host reviews guest after a completed stay. */
export function HostReviewGuestForm({ bookingId, onDone, autoFocus }: Props) {
  const { m } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);
  const [elig, setElig] = useState<ReviewEligibility | null>(null);
  const [rating, setRating] = useState(0);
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

  useEffect(() => {
    if (!autoFocus || loading) return;
    rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [autoFocus, loading, done, elig]);

  const catLabel = (key: keyof GuestReviewCategories) => {
    const map = m.reviews.guestCategories as Record<string, string>;
    return map[key] ?? key;
  };

  let body: ReactNode;
  if (loading) {
    body = <p className="muted">…</p>;
  } else if (done && !(elig?.host_editable && elig.guest_review_id)) {
    body = <p className="muted">{m.reviews.hostThanks}</p>;
  } else if (elig && !elig.host_eligible && !elig.host_editable) {
    body = (
      <p className="muted">
        {elig.host_already_reviewed
          ? m.reviews.hostThanks
          : elig.checkout_passed === false
            ? m.reviews.checkoutNotPassed
            : m.reviews.onlyCompleted}
      </p>
    );
  } else {
    const editing = Boolean(elig?.host_editable && elig.guest_review_id);
    const catsReady = CATEGORY_KEYS.every((k) => categories[k] >= 1);
    const canSubmit = rating >= 1 && catsReady && !busy;

    body = (
      <form
        className="zw-guest-review"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!canSubmit) {
            setError(m.reviews.hostFormHint);
            return;
          }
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
        <p className="muted">{m.reviews.hostFormHint}</p>
        {editing && (
          <p className="muted zw-guest-review__window">
            {m.reviews.editWindowHint}
            {elig?.host_editable_until
              ? ` · ${new Date(elig.host_editable_until).toLocaleString()}`
              : ''}
          </p>
        )}

        <label className="zw-guest-review__overall">
          {m.reviews.guestOverall}
          <StarPicker
            value={rating}
            onChange={setRating}
            disabled={busy}
            label={m.reviews.guestOverall}
          />
        </label>

        <fieldset className="zw-guest-review__cats" disabled={busy}>
          <legend>{m.reviews.categoryTitle}</legend>
          <div className="zw-guest-review__cat-grid">
            {CATEGORY_KEYS.map((key) => (
              <div key={key} className="zw-guest-review__cat">
                <span>{catLabel(key)}</span>
                <StarPicker
                  value={categories[key]}
                  onChange={(n) => setCategories((prev) => ({ ...prev, [key]: n }))}
                  disabled={busy}
                  label={catLabel(key)}
                />
              </div>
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
        <button className="btn btn-primary" type="submit" disabled={!canSubmit}>
          {editing ? m.reviews.saveEdit : m.reviews.hostSubmit}
        </button>
        {error && <p className="error">{error}</p>}
      </form>
    );
  }

  return (
    <div ref={rootRef} id="host-review">
      {body}
    </div>
  );
}
