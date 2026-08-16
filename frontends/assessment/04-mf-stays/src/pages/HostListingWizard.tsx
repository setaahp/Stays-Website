import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EXPERIENCE_CATALOG, SERVICE_CATALOG } from '../hostWizard/catalogs';
import { HostWizardShell } from '../hostWizard/HostWizardShell';
import { ActivityStep } from '../hostWizard/steps/ActivityStep';
import { CapacityAmenitiesStep } from '../hostWizard/steps/CapacityAmenitiesStep';
import { CategoryStep } from '../hostWizard/steps/CategoryStep';
import { ContentStep } from '../hostWizard/steps/ContentStep';
import { IntroStep } from '../hostWizard/steps/IntroStep';
import { LocationStep } from '../hostWizard/steps/LocationStep';
import { NotesStep } from '../hostWizard/steps/NotesStep';
import { OfferingTypeStep } from '../hostWizard/steps/OfferingTypeStep';
import { PhotosStep } from '../hostWizard/steps/PhotosStep';
import { PlaceStep } from '../hostWizard/steps/PlaceStep';
import { PricingPoliciesStep } from '../hostWizard/steps/PricingPoliciesStep';
import { PricingStep } from '../hostWizard/steps/PricingStep';
import { ReviewStep } from '../hostWizard/steps/ReviewStep';
import { useHostWizard } from '../hostWizard/useHostWizard';
import { validateStep } from '../hostWizard/validation';

export function HostListingWizard() {
  const { user } = useAuth();
  const wizard = useHostWizard(user?.id);

  useEffect(() => {
    if (wizard.step !== 'intro') return;
    document.body.classList.add('host-wizard-open');
    return () => document.body.classList.remove('host-wizard-open');
  }, [wizard.step]);

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">وارد شو</Link> تا اقامتگاهت را ثبت کنی.
      </div>
    );
  }

  if (!wizard.hydrated) {
    return (
      <div className="host-wizard host-wizard--loading">
        <p className="muted">در حال بارگذاری پیش‌نویس…</p>
      </div>
    );
  }

  const { step, form, patchForm } = wizard;

  if (step === 'intro') {
    return (
      <IntroStep
        busy={wizard.saving}
        onConfirm={() => void wizard.onNext()}
        onClose={() => void wizard.onBack()}
      />
    );
  }

  const offering = form.offering_type;
  const profile = form.offering_profile;
  const stepError = validateStep(step, form);
  const fieldError = stepError.ok ? null : stepError.message;
  const isHome = !offering || offering === 'home';

  let stepContent;
  switch (step) {
    case 'offering':
      stepContent = (
        <OfferingTypeStep
          value={form.offering_type}
          onChange={(offering_type) =>
            patchForm({
              offering_type,
              offering_profile: {
                category: '',
                activity_preset: '',
                activity_custom: '',
                extra_notes: profile.extra_notes,
              },
            })
          }
        />
      );
      break;
    case 'category':
      stepContent = (
        <CategoryStep
          catalog={offering === 'service' ? SERVICE_CATALOG : EXPERIENCE_CATALOG}
          value={profile.category}
          onChange={(category) =>
            patchForm({
              offering_profile: {
                ...profile,
                category,
                activity_preset: '',
                activity_custom: '',
              },
            })
          }
        />
      );
      break;
    case 'activity':
      stepContent = (
        <ActivityStep
          catalog={offering === 'service' ? SERVICE_CATALOG : EXPERIENCE_CATALOG}
          categoryId={profile.category}
          preset={profile.activity_preset}
          custom={profile.activity_custom}
          onPresetChange={(activity_preset) =>
            patchForm({ offering_profile: { ...profile, activity_preset } })
          }
          onCustomChange={(activity_custom) =>
            patchForm({ offering_profile: { ...profile, activity_custom, activity_preset: 'custom' } })
          }
        />
      );
      break;
    case 'place':
    case 'property':
    case 'placement':
    case 'details':
      stepContent = <PlaceStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'location':
      stepContent = isHome ? (
        <PlaceStep form={form} onChange={patchForm} error={fieldError} />
      ) : (
        <LocationStep form={form} onChange={patchForm} error={fieldError} />
      );
      break;
    case 'capacity':
    case 'basics':
    case 'amenities':
      stepContent = <CapacityAmenitiesStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'notes':
      stepContent = (
        <NotesStep
          value={profile.extra_notes}
          offeringLabel={offering === 'service' ? 'service' : 'experience'}
          onChange={(extra_notes) => patchForm({ offering_profile: { ...profile, extra_notes } })}
        />
      );
      break;
    case 'content':
    case 'title':
    case 'description':
      stepContent = <ContentStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'photos':
      stepContent = isHome ? (
        <ContentStep form={form} onChange={patchForm} error={fieldError} />
      ) : (
        <PhotosStep form={form} onChange={patchForm} error={fieldError} />
      );
      break;
    case 'pricing':
    case 'availability':
      stepContent = isHome ? (
        <PricingPoliciesStep form={form} onChange={patchForm} error={fieldError} />
      ) : (
        <PricingStep form={form} onChange={patchForm} error={fieldError} />
      );
      break;
    case 'review':
      stepContent = <ReviewStep form={form} />;
      break;
    default:
      stepContent = null;
  }

  const canContinue = validateStep(step, form).ok;

  return (
    <HostWizardShell
      step={step}
      wizardSteps={wizard.wizardSteps}
      progress={wizard.progress}
      progressSteps={wizard.progressSteps}
      error={wizard.error}
      info={wizard.info}
      saving={wizard.saving}
      draftSavedAt={wizard.draftSavedAt}
      canGoBack={wizard.canGoBack}
      isLastStep={wizard.isLastStep}
      canContinue={canContinue}
      isDemoMode={wizard.isDemoMode}
      onBack={wizard.onBack}
      onNext={wizard.onNext}
      onSaveAndExit={wizard.onSaveAndExit}
      onPublish={wizard.onPublish}
      onFillDemo={wizard.isDemoMode ? () => void wizard.fillDemoData() : undefined}
    >
      {stepContent}
    </HostWizardShell>
  );
}
