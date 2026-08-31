import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { createFlowId } from './createFlowId';
import { useWizardFeedback } from './WizardFeedback';
import {
  ensureWizardSession,
  saveWizardDraft,
  syncWizardDraftToServer,
  wizardDraftLabel,
  type WizardFlow,
} from './wizardDraft';

type SaveAndExitOptions = {
  flow: WizardFlow;
  step: string;
  /** When step is `address`, flow id may not exist in the URL yet. */
  flowId?: string;
  beforeSave?: () => void;
  exitTo?: string;
};

export function useSaveAndExit({
  flow,
  step,
  flowId: flowIdProp,
  beforeSave,
  exitTo,
}: SaveAndExitOptions) {
  const navigate = useNavigate();
  const { id: routeId } = useParams();
  const { user } = useAuth();
  const { showFeedback } = useWizardFeedback();
  const [saving, setSaving] = useState(false);
  const flowId = flowIdProp ?? routeId ?? '';

  useEffect(() => {
    if (flowId) ensureWizardSession(flow, flowId);
  }, [flow, flowId]);

  return useCallback(async () => {
    if (saving) return;
    const id = flowId || createFlowId();
    const label = wizardDraftLabel(flow);

    try {
      beforeSave?.();
    } catch {
      showFeedback({
        variant: 'error',
        title: 'ذخیره نشد',
        message: 'قبل از خروج، اطلاعات این مرحله ذخیره نشد. لطفاً دوباره تلاش کنید.',
      });
      return;
    }

    setSaving(true);
    try {
      const localOk = saveWizardDraft(flow, id, step);

      if (user?.id) {
        try {
          const { listingId, synced } = await syncWizardDraftToServer(user.id, flow, id, step);
          showFeedback({
            variant: 'success',
            title: synced ? 'پیش‌نویس ذخیره شد' : 'پیش‌نویس محلی ذخیره شد',
            message: synced
              ? `پیشرفت ${label} شما در حساب کاربری ذخیره شد${listingId ? ` (پیش‌نویس #${listingId})` : ''}.`
              : `پیشرفت ${label} فقط روی این دستگاه ذخیره شد — اتصال سرور برقرار نشد.`,
            onClose: () => navigate(exitTo ?? '/'),
          });
          return;
        } catch {
          /* fall through to offline-only feedback */
        }
      }

      if (localOk) {
        showFeedback({
          variant: 'success',
          title: 'پیش‌نویس محلی ذخیره شد',
          message: user?.id
            ? `پیشرفت ${label} روی این دستگاه نگه داشته شد. برای همگام‌سازی با حساب، دوباره «ذخیره و خروج» را بزنید.`
            : `پیشرفت ${label} شما نگه داشته شد. برای ذخیره در حساب، وارد شوید و دوباره تلاش کنید.`,
          onClose: () => navigate(exitTo ?? '/'),
        });
      } else {
        showFeedback({
          variant: 'error',
          title: 'ذخیره نشد',
          message:
            'مشکلی در ذخیره پیش‌نویس پیش آمد. حافظه مرورگر ممکن است پر باشد — لطفاً دوباره تلاش کنید.',
        });
      }
    } finally {
      setSaving(false);
    }
  }, [navigate, flow, flowId, step, beforeSave, exitTo, showFeedback, user?.id, saving]);
}
