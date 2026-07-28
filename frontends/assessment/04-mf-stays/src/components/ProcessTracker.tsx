export type StepVisualStatus = 'completed' | 'active' | 'locked' | 'failed';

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
    <svg width="18" height="18" viewBox="0 0 14 14" aria-hidden>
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

function FailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 14 14" aria-hidden>
      <path
        d="M3.5 3.5 10.5 10.5M10.5 3.5 3.5 10.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ProcessTracker({ steps, compact }: Props) {
  if (!steps.length) return null;

  return (
    <nav
      className={`process-tracker${compact ? ' process-tracker--compact' : ''}`}
      aria-label="زمان‌بندی رزرو"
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
              {item.status === 'failed' && <FailIcon />}
              {item.status === 'active' && <span className="process-tracker__dot" />}
              {item.status === 'locked' && <span className="process-tracker__num">{index + 1}</span>}
            </span>
            <span className="process-tracker__label">{item.label}</span>
            {index < steps.length - 1 && <span className="process-tracker__connector" aria-hidden />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
