import { useEffect, type ReactNode } from 'react';

import { Link } from 'react-router-dom';

import { ProcessTracker, type ProcessTrackerStep } from '../components/ProcessTracker';

import { en } from '../i18n/en';

import { STEP_HEADINGS, STEP_LABELS } from './constants';
import { HOST_BECOME_FLOW_KEY } from './flowMeta';

import type { WizardStep } from './types';



type Props = {

  step: WizardStep;

  wizardSteps: WizardStep[];

  progress: number;

  progressSteps?: ProcessTrackerStep[];

  children: ReactNode;

  error: string | null;
  info?: string | null;
  saving: boolean;

  canGoBack: boolean;

  isLastStep: boolean;

  isDemoMode?: boolean;

  onBack: () => void;

  onNext: () => void;

  onSaveAndExit: () => void;

  onPublish: () => void;

  onFillDemo?: () => void;

};



export function HostWizardShell({

  step,

  wizardSteps,

  progress,

  progressSteps,

  children,

  error,
  info,
  saving,

  canGoBack,

  isLastStep,

  isDemoMode,

  onBack,

  onNext,

  onSaveAndExit,

  onPublish,

  onFillDemo,

}: Props) {

  const stepNum = wizardSteps.indexOf(step) + 1;



  useEffect(() => {

    document.body.classList.add('host-wizard-open');

    return () => document.body.classList.remove('host-wizard-open');

  }, []);



  return (

    <div className="host-wizard">

      {isDemoMode && (

        <div className="host-wizard__demo-bar" role="status">

          <span className="host-wizard__demo-badge">Demo</span>

          <span className="host-wizard__demo-text">{en.host.demoBanner}</span>

          {onFillDemo && (

            <button type="button" className="btn btn-outline btn-sm host-wizard__demo-fill" onClick={onFillDemo} disabled={saving}>

              {en.host.demoFill}

            </button>

          )}

        </div>

      )}



      <header className="host-wizard__header">

        <Link to="/host/listings" className="host-wizard__logo">

          Stays

        </Link>

        <button type="button" className="host-wizard__save-exit" onClick={onSaveAndExit} disabled={saving}>

          Save & exit

        </button>

      </header>



      <div className="host-wizard__progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>

        <div className="host-wizard__progress-fill" style={{ width: `${progress}%` }} />

      </div>

      {progressSteps && progressSteps.length > 0 && (
        <ProcessTracker steps={progressSteps} compact />
      )}



      <main className="host-wizard__main">

        <p className="host-wizard__step-label muted" title={HOST_BECOME_FLOW_KEY}>

          Step {stepNum} of {wizardSteps.length} · {STEP_LABELS[step]}

        </p>

        <h1 className="host-wizard__title">{STEP_HEADINGS[step]}</h1>

        <div className="host-wizard__content">{children}</div>

        {info && <p className="muted host-wizard__info">{info}</p>}
        {error && <p className="error host-wizard__error">{error}</p>}

      </main>



      <footer className="host-wizard__footer">

        <button type="button" className="btn btn-ghost host-wizard__back" onClick={onBack} disabled={saving}>

          {canGoBack ? 'Back' : 'Cancel'}

        </button>

        <div className="host-wizard__footer-actions">

          {!isLastStep ? (

            <button type="button" className="btn btn-primary host-wizard__next" onClick={onNext} disabled={saving}>

              {saving ? 'Saving…' : 'Next'}

            </button>

          ) : (

            <button type="button" className="btn btn-primary host-wizard__next" onClick={onPublish} disabled={saving}>

              {saving ? 'Publishing…' : isDemoMode ? en.host.publishDemo : 'Publish listing'}

            </button>

          )}

        </div>

      </footer>

    </div>

  );

}


