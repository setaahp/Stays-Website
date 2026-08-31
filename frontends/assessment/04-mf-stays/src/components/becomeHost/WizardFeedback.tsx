import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Check, X } from 'lucide-react';

export type WizardFeedbackVariant = 'success' | 'error';

export type WizardFeedbackOptions = {
  variant: WizardFeedbackVariant;
  title: string;
  message: string;
  /** Called when the dialog closes (button, overlay, or auto). */
  onClose?: () => void;
  autoCloseMs?: number;
};

type WizardFeedbackContextValue = {
  showFeedback: (options: WizardFeedbackOptions) => void;
};

const WizardFeedbackContext = createContext<WizardFeedbackContextValue | null>(null);

export function WizardFeedbackProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(WizardFeedbackOptions & { open: true }) | { open: false }>({
    open: false,
  });
  const timerRef = useRef<number | null>(null);
  const onCloseRef = useRef<(() => void) | undefined>(undefined);
  const didCloseRef = useRef(false);

  const close = useCallback(() => {
    if (didCloseRef.current) return;
    didCloseRef.current = true;

    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const cb = onCloseRef.current;
    onCloseRef.current = undefined;
    // Run navigation/cleanup before unmounting so the click cannot fall through.
    cb?.();
    setState({ open: false });
  }, []);

  const showFeedback = useCallback((options: WizardFeedbackOptions) => {
    didCloseRef.current = false;
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onCloseRef.current = options.onClose;
    setState({ open: true, ...options });
    const delay = options.autoCloseMs ?? 2800;
    if (delay > 0) {
      timerRef.current = window.setTimeout(close, delay);
    }
  }, [close]);

  useEffect(() => () => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
  }, []);

  const value = useMemo(() => ({ showFeedback }), [showFeedback]);

  return (
    <WizardFeedbackContext.Provider value={value}>
      {children}
      {state.open ? (
        <div
          className="wz-feedback-overlay"
          role="presentation"
          onClick={close}
          dir="rtl"
          style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}
        >
          <div
            className="wz-feedback-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wz-feedback-title"
            onClick={e => e.stopPropagation()}
          >
            <div
              className={`wz-feedback-icon wz-feedback-icon--${state.variant}`}
              aria-hidden
            >
              {state.variant === 'success' ? (
                <Check size={28} strokeWidth={2.5} />
              ) : (
                <X size={28} strokeWidth={2.5} />
              )}
            </div>
            <h2 id="wz-feedback-title" className="wz-feedback-title">
              {state.title}
            </h2>
            <p className="wz-feedback-message">{state.message}</p>
            <button type="button" className="wz-feedback-btn" onClick={close}>
              باشه
            </button>
          </div>
        </div>
      ) : null}
      <style>{`
        .wz-feedback-overlay {
          position: fixed; inset: 0; z-index: 9999;
          background: rgba(0, 0, 0, 0.45);
          display: flex; align-items: center; justify-content: center;
          padding: 24px;
        }
        .wz-feedback-card {
          background: #FFF; border-radius: 20px; max-width: 400px; width: 100%;
          padding: 32px 28px 24px; text-align: center;
          box-shadow: 0 24px 64px rgba(0,0,0,0.18);
        }
        .wz-feedback-icon {
          width: 56px; height: 56px; border-radius: 9999px;
          display: inline-flex; align-items: center; justify-content: center;
          margin: 0 auto 20px;
        }
        .wz-feedback-icon--success { background: #DCF5E3; color: #008A05; }
        .wz-feedback-icon--error { background: #FFF0F0; color: #C13515; }
        .wz-feedback-title {
          margin: 0 0 10px; font-size: 20px; font-weight: 700; color: #222;
        }
        .wz-feedback-message {
          margin: 0 0 24px; font-size: 15px; line-height: 1.65; color: #717171;
        }
        .wz-feedback-btn {
          width: 100%; border: none; border-radius: 12px; padding: 14px 20px;
          background: #222; color: #FFF; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit;
        }
        .wz-feedback-btn:hover { background: #333; }
      `}</style>
    </WizardFeedbackContext.Provider>
  );
}

export function useWizardFeedback(): WizardFeedbackContextValue {
  const ctx = useContext(WizardFeedbackContext);
  if (!ctx) throw new Error('useWizardFeedback must be used within WizardFeedbackProvider');
  return ctx;
}
