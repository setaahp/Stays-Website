import { useI18n } from '../i18n/LocaleContext';
import {
  resolveExperienceItinerary,
  type ExperienceItineraryStep,
} from '../utils/experienceItinerary';
import { ListingPhoto } from './ListingPhoto';

type ListingLike = {
  description?: string | null;
  duration_minutes?: number | null;
  offering_profile?: {
    what_youll_do?: ExperienceItineraryStep[] | unknown;
    extra_notes?: string | null;
  } | null;
};

type Props = {
  listing: ListingLike;
};

/** Experience-only “What you’ll do” — vertical text timeline with optional photos. */
export function ExperienceWhatYoullDo({ listing }: Props) {
  const { m } = useI18n();
  const steps = resolveExperienceItinerary(listing, {
    meetTitle: m.detail.whatYoullDoMeetTitle,
    meetBody: m.detail.whatYoullDoMeetBody,
    mainTitle: m.detail.whatYoullDoMainTitle,
    mainBody: m.detail.whatYoullDoMainBody,
    wrapTitle: m.detail.whatYoullDoWrapTitle,
    wrapBody: m.detail.whatYoullDoWrapBody,
  });

  if (steps.length === 0) return null;

  return (
    <section className="detail-section exp-what" id="what-youll-do">
      <h2>{m.detail.whatYoullDo}</h2>
      <ol className="exp-what__timeline">
        {steps.map((step, i) => (
          <li key={`${step.title}-${i}`} className="exp-what__item">
            <div className="exp-what__rail" aria-hidden>
              <span className="exp-what__dot" />
              {i < steps.length - 1 ? <span className="exp-what__line" /> : null}
            </div>
            <div className="exp-what__body">
              <h3 className="exp-what__title">{step.title}</h3>
              {step.description ? <p className="exp-what__desc">{step.description}</p> : null}
              {step.photo_url ? (
                <ListingPhoto className="exp-what__photo" src={step.photo_url} alt="" loading="lazy" />
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
