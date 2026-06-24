export type StepVisualStatus = 'completed' | 'active' | 'locked';

export type ProcessTrackerStep = {
  step: string;
  label: string;
  status: StepVisualStatus;
};

type Props = {
  steps: ProcessTrackerStep[];
  compact?: boolean;
};

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <path
        d="M2.5 7.2 5.4 10.1 11.5 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
      <rect x="2.5" y="5" width="7" height="5.5" rx="1" fill="currentColor" />
      <path
        d="M4 5V3.5a2 2 0 0 1 4 0V5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function ProcessTracker({ steps, compact }: Props) {
  if (!steps.length) return null;

  return (
    <nav
      className={`process-tracker${compact ? ' process-tracker--compact' : ''}`}
      aria-label="Workflow progress"
    >
      <ol className="process-tracker__list">
        {steps.map((item, index) => (
          <li
            key={item.step}
            className={`process-tracker__item process-tracker__item--${item.status}`}
            aria-current={item.status === 'active' ? 'step' : undefined}
          >
            <span className="process-tracker__marker" aria-hidden>
              {item.status === 'completed' && <CheckIcon />}
              {item.status === 'locked' && <LockIcon />}
              {item.status === 'active' && <span className="process-tracker__dot" />}
            </span>
            <span className="process-tracker__label">{item.label}</span>
            {index < steps.length - 1 && <span className="process-tracker__connector" aria-hidden />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
