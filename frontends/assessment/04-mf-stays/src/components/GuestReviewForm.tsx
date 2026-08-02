import { useEffect, useMemo, useRef, useState } from 'react';
import { staysApi, type ListingReviewCategories, type ReviewEligibility } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';

const CATEGORY_KEYS: Array<keyof ListingReviewCategories> = [
  'cleanliness',
  'accuracy',
  'check_in',
  'communication',
  'location',
  'value',
];

function emptyCats(): ListingReviewCategories {
  return {
    cleanliness: 0,
    accuracy: 0,
    communication: 0,
    location: 0,
    check_in: 0,
    value: 0,
  };
}

function avgCats(cats: ListingReviewCategories): number {
  const vals = CATEGORY_KEYS.map((k) => cats[k]).filter((n) => n >= 1);
  if (!vals.length) return 5;
  return Math.max(1, Math.min(5, Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)));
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
  /** Scroll form into view on mount (e.g. from notification / trip CTA). */
  autoFocus?: boolean;
};

const REVEAL_POLL_MS = 12_000;

/** Multi-step guest review: categories → overall+text → private + confirm. */
export function GuestReviewForm({ bookingId, onDone, autoFocus }: Props) {
  const { m } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);
  const [elig, setElig] = useState<ReviewEligibility | null>(null);
  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<ListingReviewCategories>(emptyCats());
  const [rating, setRating] = useState(5);
  const [ratingTouched, setRatingTouched] = useState(false);
  const [comment, setComment] = useState('');
  const [privateFeedback, setPrivateFeedback] = useState('');
  const [confirmPublic, setConfirmPublic] = useState(false);
  const [done, setDone] = useState(false);
  const [pendingReveal, setPendingReveal] = useState(false);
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
        if (r.already_reviewed && !r.editable) {
          setDone(true);
          setPendingReveal(Boolean(r.pending_reveal));
        }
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

  const suggested = useMemo(() => avgCats(categories), [categories]);
  useEffect(() => {
    if (!ratingTouched) setRating(suggested);
  }, [suggested, ratingTouched]);

  const catsComplete = CATEGORY_KEYS.every((k) => categories[k] >= 1 && categories[k] <= 5);
  const commentOk = comment.trim().length >= 10;

  const onThankYouScreen =
    (done && !(elig?.editable && elig.review_id)) ||
    Boolean(elig && !elig.eligible && !elig.editable && elig.already_reviewed);
  const awaitingReveal = !loading && pendingReveal && onThankYouScreen;

  useEffect(() => {
    if (!awaitingReveal) return;

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const stop = () => {
      if (intervalId != null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const refresh = () => {
      staysApi
        .reviewEligibility(bookingId)
        .then((r) => {
          if (cancelled) return;
          setElig(r);
          setPendingReveal(Boolean(r.pending_reveal));
          if (r.revealed || !r.pending_reveal) stop();
        })
        .catch(() => {});
    };

    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    intervalId = setInterval(refresh, REVEAL_POLL_MS);

    return () => {
      cancelled = true;
      stop();
      window.removeEventListener('focus', onFocus);
    };
  }, [bookingId, awaitingReveal]);

  const catLabel = (key: keyof ListingReviewCategories) => {
    const map = m.reviews.categories as Record<string, string>;
    return map[key] ?? key;
  };

  if (loading) {
    return (
      <div ref={rootRef}>
        <p className="muted">…</p>
      </div>
    );
  }
  if (done && !(elig?.editable && elig.review_id)) {
    return (
      <div ref={rootRef} className="zw-guest-review__done">
        <p className="muted">{m.trips.reviewThanks}</p>
        {pendingReveal ? <p className="muted">{m.reviews.pendingReveal}</p> : null}
      </div>
    );
  }
  if (elig && !elig.eligible && !elig.editable) {
    if (elig.already_reviewed) {
      return (
        <div ref={rootRef} className="zw-guest-review__done">
          <p className="muted">{m.trips.reviewThanks}</p>
          {pendingReveal ? <p className="muted">{m.reviews.pendingReveal}</p> : null}
        </div>
      );
    }
    if (elig.checkout_passed === false) {
      return (
        <div ref={rootRef}>
          <p className="muted">{m.reviews.checkoutNotPassed}</p>
        </div>
      );
    }
    return (
      <div ref={rootRef}>
        <p className="muted">{m.reviews.onlyCompleted}</p>
      </div>
    );
  }

  const editing = Boolean(elig?.editable && elig.review_id);

  async function submit() {
    if (!confirmPublic) {
      setError(m.reviews.confirmRequired);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const payload = {
        rating,
        rating_host: rating,
        comment: comment.trim(),
        categories,
        private_feedback: privateFeedback.trim() || undefined,
      };
      let revealed = false;
      if (editing && elig?.review_id) {
        const r = await staysApi.updateReview(elig.review_id, payload);
        revealed = Boolean((r.data as { revealed_at?: string | null })?.revealed_at);
      } else {
        const r = await staysApi.review({
          booking_id: bookingId,
          ...payload,
        });
        revealed = Boolean((r.data as { revealed?: boolean })?.revealed);
        setPendingReveal(Boolean((r.data as { pending_reveal?: boolean })?.pending_reveal));
      }
      if (revealed) setPendingReveal(false);
      setDone(true);
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={rootRef} className="zw-guest-review">
      <p className="muted">{m.reviews.guestFormHint}</p>
      <div className="zw-guest-review__steps" aria-label={m.reviews.stepsLabel}>
        {[1, 2, 3].map((n) => (
          <span key={n} className={`zw-guest-review__step-dot${step === n ? ' is-active' : ''}${step > n ? ' is-done' : ''}`}>
            {n}
          </span>
        ))}
      </div>

      {editing && (
        <p className="muted zw-guest-review__window">
          {m.reviews.editWindowHint}
          {elig?.editable_until ? ` · ${new Date(elig.editable_until).toLocaleString()}` : ''}
        </p>
      )}

      {step === 1 && (
        <fieldset className="zw-guest-review__cats" disabled={busy}>
          <legend>{m.reviews.step1Title}</legend>
          <p className="muted">{m.reviews.step1Hint}</p>
          <div className="zw-guest-review__cat-grid">
            {CATEGORY_KEYS.map((key) => (
              <div key={key} className="zw-guest-review__cat">
                <span>{catLabel(key)}</span>
                <StarPicker
                  label={catLabel(key)}
                  value={categories[key]}
                  disabled={busy}
                  onChange={(n) => setCategories((prev) => ({ ...prev, [key]: n }))}
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!catsComplete || busy}
            onClick={() => setStep(2)}
          >
            {m.reviews.next}
          </button>
        </fieldset>
      )}

      {step === 2 && (
        <div className="zw-guest-review__step">
          <h3 className="zw-guest-review__title">{m.reviews.step2Title}</h3>
          <p className="muted">{m.reviews.step2Hint}</p>
          <label className="zw-guest-review__overall">
            <span>{m.trips.reviewListing}</span>
            <StarPicker
              label={m.trips.reviewListing}
              value={rating}
              disabled={busy}
              onChange={(n) => {
                setRatingTouched(true);
                setRating(n);
              }}
            />
            {!ratingTouched ? (
              <span className="muted zw-guest-review__suggest">{m.reviews.suggestedFromCategories}</span>
            ) : null}
          </label>
          <textarea
            className="input"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={m.reviews.publicPlaceholder}
            disabled={busy}
          />
          <p className={`muted${comment.trim().length > 0 && !commentOk ? ' error' : ''}`}>
            {m.reviews.minCharsHint}
          </p>
          <div className="zw-guest-review__nav">
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setStep(1)}>
              {m.reviews.back}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!commentOk || busy}
              onClick={() => setStep(3)}
            >
              {m.reviews.next}
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="zw-guest-review__step">
          <h3 className="zw-guest-review__title">{m.reviews.step3Title}</h3>
          <p className="muted">{m.reviews.step3Hint}</p>
          <textarea
            className="input"
            rows={3}
            value={privateFeedback}
            onChange={(e) => setPrivateFeedback(e.target.value)}
            placeholder={m.reviews.privatePlaceholder}
            disabled={busy}
          />
          <label className="zw-guest-review__confirm">
            <input
              type="checkbox"
              checked={confirmPublic}
              onChange={(e) => setConfirmPublic(e.target.checked)}
              disabled={busy}
            />
            <span>{m.reviews.publicConfirm}</span>
          </label>
          <div className="zw-guest-review__nav">
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setStep(2)}>
              {m.reviews.back}
            </button>
            <button type="button" className="btn btn-primary" disabled={busy || !confirmPublic} onClick={() => void submit()}>
              {editing ? m.reviews.saveEdit : m.trips.reviewSubmit}
            </button>
          </div>
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  );
}
