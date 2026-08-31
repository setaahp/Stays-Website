import type { CSSProperties, ReactNode } from 'react';

/** Space to reserve above the fixed footer so content is not covered. */
export const WIZARD_FOOTER_CONTENT_PAD_PX = 120;

/** Default dark sidebar width used by service/experience host flows. */
export const WIZARD_SIDEBAR_WIDTH_PX = 90;

export type WizardFooterBarProps = {
  /** Custom left-side content (tips, skip, reorder). Overrides back link. */
  left?: ReactNode;
  /** Underlined back control when `left` is not provided. */
  onBack?: () => void;
  backLabel?: string;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  nextType?: 'button' | 'submit';
  /** Optional message row above the buttons (errors / hints). */
  message?: ReactNode;
  /** Stay-style progress segments above the bar. */
  progress?: { filled: number; total: number };
  /**
   * Offset from the inline-end edge for the dark sidebar.
   * Service/experience wizards: 90. Stay (no sidebar): 0.
   */
  sidebarWidth?: number;
  className?: string;
  style?: CSSProperties;
  /** Replace the whole button row (left + next). */
  children?: ReactNode;
};

/**
 * Fixed bottom nav bar for become-a-host wizard steps.
 * Stays pinned to the viewport; page content scrolls independently.
 */
export function WizardFooterBar({
  left,
  onBack,
  backLabel = 'بازگشت',
  onNext,
  nextLabel = 'بعدی',
  nextDisabled = false,
  nextType = 'button',
  message,
  progress,
  sidebarWidth = WIZARD_SIDEBAR_WIDTH_PX,
  className,
  style,
  children,
}: WizardFooterBarProps) {
  const nextEnabled = !nextDisabled && typeof onNext === 'function';

  const leftNode =
    left !== undefined ? (
      left
    ) : onBack ? (
      <button type="button" className="wfb-back" onClick={onBack}>
        {backLabel}
      </button>
    ) : (
      <div />
    );

  return (
    <footer
      className={['wfb-bar', className].filter(Boolean).join(' ')}
      style={
        {
          '--wfb-sidebar': `${Math.max(0, sidebarWidth)}px`,
          ...style,
        } as CSSProperties
      }
    >
      {progress && progress.total > 0 ? (
        <div className="wfb-progress" aria-hidden>
          {Array.from({ length: progress.total }, (_, i) => (
            <div
              key={i}
              className={`wfb-progress-seg${i < progress.filled ? ' wfb-progress-seg--on' : ''}`}
            />
          ))}
        </div>
      ) : null}

      {message ? <div className="wfb-message">{message}</div> : null}

      <div className="wfb-row">
        {children ?? (
          <>
            <div className="wfb-left">{leftNode}</div>
            {onNext ? (
              <button
                type={nextType}
                className={`wfb-next${nextEnabled ? ' wfb-next--on' : ''}`}
                disabled={!nextEnabled}
                onClick={() => {
                  if (!nextEnabled) return;
                  onNext();
                }}
                onMouseEnter={e => {
                  if (nextEnabled) e.currentTarget.style.backgroundColor = '#333';
                }}
                onMouseLeave={e => {
                  if (nextEnabled) e.currentTarget.style.backgroundColor = '#222';
                }}
              >
                {nextLabel}
              </button>
            ) : null}
          </>
        )}
      </div>

      <style>{`
        .wfb-bar {
          position: fixed;
          bottom: 0;
          inset-inline-start: 0;
          inset-inline-end: var(--wfb-sidebar, 0px);
          z-index: 40;
          background: #FFFFFF;
          border-top: 1px solid #EBEBEB;
          box-sizing: border-box;
          font-family: inherit;
        }
        .wfb-progress {
          display: flex;
          gap: 3px;
          height: 4px;
        }
        .wfb-progress-seg {
          flex: 1;
          background: #DDDDDD;
        }
        .wfb-progress-seg--on {
          background: #222222;
        }
        .wfb-message {
          padding: 10px 40px 0;
          font-size: 14px;
          color: #C13515;
          line-height: 1.4;
        }
        .wfb-row {
          padding: 20px 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          box-sizing: border-box;
        }
        .wfb-left {
          min-width: 0;
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .wfb-back,
        .wfb-text-btn {
          background: none;
          border: none;
          cursor: pointer;
          font-size: 15px;
          font-weight: 600;
          color: #222222;
          text-decoration: underline;
          font-family: inherit;
          padding: 0;
        }
        .wfb-back:hover,
        .wfb-text-btn:hover {
          color: #000000;
        }
        .wfb-next {
          border: none;
          border-radius: 12px;
          padding: 14px 32px;
          background: #EBEBEB;
          color: #B0B0B0;
          font-size: 16px;
          font-weight: 600;
          cursor: not-allowed;
          font-family: inherit;
          transition: background-color .15s;
          flex-shrink: 0;
        }
        .wfb-next--on {
          background: #222222;
          color: #FFFFFF;
          cursor: pointer;
        }
        @media (max-width: 700px) {
          .wfb-bar {
            inset-inline-end: 0;
          }
          .wfb-row {
            padding: 16px 20px;
          }
          .wfb-message {
            padding-left: 20px;
            padding-right: 20px;
          }
          .wfb-next {
            padding: 12px 24px;
            font-size: 15px;
          }
        }
      `}</style>
    </footer>
  );
}

/** Underlined text control for left slot (e.g. «نکات بیشتر»). */
export function WizardFooterTextButton({
  children = 'نکات بیشتر',
  onClick,
  className,
}: {
  children?: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button type="button" className={['wfb-text-btn', className].filter(Boolean).join(' ')} onClick={onClick}>
      {children}
    </button>
  );
}
