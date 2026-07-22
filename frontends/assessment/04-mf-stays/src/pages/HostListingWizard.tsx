import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EXPERIENCE_CATALOG, SERVICE_CATALOG } from '../hostWizard/catalogs';
import { HostWizardShell } from '../hostWizard/HostWizardShell';
import { ActivityStep } from '../hostWizard/steps/ActivityStep';
import { AmenitiesStep } from '../hostWizard/steps/AmenitiesStep';
import { CategoryStep } from '../hostWizard/steps/CategoryStep';
import { LocationStep } from '../hostWizard/steps/LocationStep';
import { NotesStep } from '../hostWizard/steps/NotesStep';
import { OfferingTypeStep } from '../hostWizard/steps/OfferingTypeStep';
import { PhotosStep } from '../hostWizard/steps/PhotosStep';
import { PricingCalendarStep } from '../hostWizard/steps/PricingCalendarStep';
import { PropertyDetailsStep } from '../hostWizard/steps/PropertyDetailsStep';
import { useHostWizard } from '../hostWizard/useHostWizard';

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
    case 'details':
      stepContent = <PropertyDetailsStep form={form} onChange={patchForm} />;
      break;
    case 'location':
      stepContent = <LocationStep form={form} onChange={patchForm} />;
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
      stepContent = <AmenitiesStep form={form} onChange={patchForm} />;
      break;
    case 'photos':
      stepContent = <PhotosStep form={form} onChange={patchForm} />;
      break;
    case 'pricing':
      stepContent = (
        <PricingCalendarStep
          form={form}
          draftId={wizard.draftId}
          onChange={patchForm}
          saveDraft={() => wizard.saveDraft()}
        />
      );
      break;
    default:
      stepContent = null;
  }

  return (
    <HostWizardShell
      step={step}
      wizardSteps={wizard.wizardSteps}
      progress={wizard.progress}
      progressSteps={wizard.progressSteps}
      error={wizard.error}
      info={wizard.info}
      saving={wizard.saving}
      canGoBack={wizard.canGoBack}
      isLastStep={wizard.isLastStep}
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
