import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ProcessTracker, type ProcessTrackerStep } from '../components/ProcessTracker';
import { useI18n } from '../i18n/LocaleContext';
import { STEP_HEADINGS, STEP_LABELS, STEP_LEADS } from './constants';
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
  draftSavedAt?: string | null;
  canGoBack: boolean;
  isLastStep: boolean;
  canContinue?: boolean;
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
  draftSavedAt,
  canGoBack,
  isLastStep,
  canContinue = true,
  isDemoMode,
  onBack,
  onNext,
  onSaveAndExit,
  onPublish,
  onFillDemo,
}: Props) {
  const { m } = useI18n();
  // Intro is Step 0 — numbered flow starts at Phase 1.
  const flowSteps: WizardStep[] = wizardSteps.filter((s) => s !== 'intro');
  const stepNum = Math.max(1, flowSteps.indexOf(step) + 1);
  const stepTotal = flowSteps.length || wizardSteps.length;
  const nextDisabled = saving || !canContinue;
  const visibleInfo =
    info && info.includes('completed successfully') && info.includes('Proceed to') ? null : info;

  useEffect(() => {
    document.body.classList.add('host-wizard-open');
    return () => document.body.classList.remove('host-wizard-open');
  }, []);

  return (
    <div className="host-wizard">
      {isDemoMode && (
        <div className="host-wizard__demo-bar" role="status">
          <span className="host-wizard__demo-badge">دمو</span>
          <span className="host-wizard__demo-text">{m.host.demoBanner}</span>
          {onFillDemo && (
            <button
              type="button"
              className="btn btn-outline btn-sm host-wizard__demo-fill"
              onClick={onFillDemo}
              disabled={saving}
            >
              {m.host.demoFill}
            </button>
          )}
        </div>
      )}

      <header className="host-wizard__header">
        <Link to="/host/listings" className="host-wizard__logo">
          ساباط
        </Link>
        <div className="host-wizard__header-actions">
          {draftSavedAt ? (
            <span className="host-wizard__autosave muted" role="status">
              پیش‌نویس ذخیره شد
            </span>
          ) : null}
          <button type="button" className="host-wizard__save-exit" onClick={onSaveAndExit} disabled={saving}>
            ذخیره و خروج
          </button>
        </div>
      </header>

      <div
        className="host-wizard__progress"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="host-wizard__progress-fill" style={{ width: `${progress}%` }} />
      </div>

      <div className="host-wizard__container">
        {progressSteps && progressSteps.length > 0 && (
          <div className="host-wizard__stepper-wrap">
            <ProcessTracker
              steps={progressSteps.map((s) => ({
                ...s,
                label: STEP_LABELS[s.step as WizardStep] ?? s.label,
              }))}
            />
          </div>
        )}

        <main className="host-wizard__main">
          <header className="host-wizard__hero">
            <p className="host-wizard__step-label" title={HOST_BECOME_FLOW_KEY}>
              گام {stepNum.toLocaleString('fa-IR')} از {stepTotal.toLocaleString('fa-IR')}
              <span className="host-wizard__step-sep">·</span>
              {STEP_LABELS[step]}
            </p>
            <h1 className="host-wizard__title">{STEP_HEADINGS[step]}</h1>
            <p className="host-wizard__lead">{STEP_LEADS[step]}</p>
          </header>

          <div key={step} className="host-wizard__content host-wizard__content--enter">
            {children}
          </div>

          {visibleInfo && <p className="muted host-wizard__info">{visibleInfo}</p>}
          {error && <p className="error host-wizard__error">{error}</p>}
        </main>
      </div>

      <footer className="host-wizard__footer">
        <div className="host-wizard__footer-inner">
          <button type="button" className="btn btn-ghost host-wizard__back" onClick={onBack} disabled={saving}>
            {canGoBack ? 'قبلی' : 'انصراف'}
          </button>
          <div className="host-wizard__footer-actions">
            {!isLastStep ? (
              <button
                type="button"
                className="btn btn-primary host-wizard__next"
                onClick={onNext}
                disabled={nextDisabled}
              >
                {saving ? 'در حال ذخیره…' : 'بعدی'}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary host-wizard__next"
                onClick={onPublish}
                disabled={saving}
              >
                {saving ? 'در حال انتشار…' : isDemoMode ? m.host.publishDemo : 'انتشار آگهی'}
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
