import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EXPERIENCE_CATALOG, SERVICE_CATALOG } from '../hostWizard/catalogs';
import { HostWizardShell } from '../hostWizard/HostWizardShell';
import { ActivityStep } from '../hostWizard/steps/ActivityStep';
import { AmenitiesStep } from '../hostWizard/steps/AmenitiesStep';
import { AvailabilityStep } from '../hostWizard/steps/AvailabilityStep';
import { BasicsStep } from '../hostWizard/steps/BasicsStep';
import { CategoryStep } from '../hostWizard/steps/CategoryStep';
import { DescriptionStep } from '../hostWizard/steps/DescriptionStep';
import { LocationStep } from '../hostWizard/steps/LocationStep';
import { NotesStep } from '../hostWizard/steps/NotesStep';
import { OfferingTypeStep } from '../hostWizard/steps/OfferingTypeStep';
import { PhotosStep } from '../hostWizard/steps/PhotosStep';
import { PlacementStep } from '../hostWizard/steps/PlacementStep';
import { PricingStep } from '../hostWizard/steps/PricingStep';
import { PropertyTypeStep } from '../hostWizard/steps/PropertyTypeStep';
import { ReviewStep } from '../hostWizard/steps/ReviewStep';
import { TitleStep } from '../hostWizard/steps/TitleStep';
import { useHostWizard } from '../hostWizard/useHostWizard';
import { validateStep } from '../hostWizard/validation';

export function HostListingWizard() {
  const { user } = useAuth();
  const wizard = useHostWizard(user?.id);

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
  const offering = form.offering_type;
  const profile = form.offering_profile;
  const stepError = validateStep(step, form);
  const fieldError = stepError.ok ? null : stepError.message;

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
    case 'property':
    case 'details':
      stepContent = <PropertyTypeStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'placement':
      stepContent = <PlacementStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'location':
      stepContent = <LocationStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'basics':
      stepContent = <BasicsStep form={form} onChange={patchForm} error={fieldError} />;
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
    case 'amenities':
      stepContent = <AmenitiesStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'photos':
      stepContent = <PhotosStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'title':
      stepContent = <TitleStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'description':
      stepContent = <DescriptionStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'pricing':
      stepContent = <PricingStep form={form} onChange={patchForm} error={fieldError} />;
      break;
    case 'availability':
      stepContent = (
        <AvailabilityStep
          form={form}
          draftId={wizard.draftId}
          onChange={patchForm}
          saveDraft={() => wizard.saveDraft()}
          error={fieldError}
        />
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
