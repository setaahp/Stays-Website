import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { staysApi } from '../../api/client';
import { publishWizardSession } from '../../becomeHost/publish';
import { useAuth } from '../../context/AuthContext';
import { validateIranSheba } from '../../lib/iranSheba';
import { useWizardFeedback } from './WizardFeedback';
import {
  clearFlowSessionStorage,
  clearWizardDraft,
  getWizardFlowId,
  loadWizardDraft,
  snapshotSession,
  syncWizardDraftToServer,
  type WizardFlow,
} from './wizardDraft';

export function useWizardPublish(flow: WizardFlow) {
  const navigate = useNavigate();
  const { user, refresh, setViewMode } = useAuth();
  const { showFeedback } = useWizardFeedback();
  const [publishing, setPublishing] = useState(false);
  const finishedRef = useRef(false);

  const flowLabel =
    flow === 'stay' ? 'اقامتگاه' : flow === 'service' ? 'سرویس' : 'تجربه';

  const goHome = useCallback(() => {
    navigate('/', { replace: true });
  }, [navigate]);

  const requestPublish = useCallback(
    async (persist: () => void) => {
      if (publishing || finishedRef.current) return;
      setPublishing(true);
      try {
        persist();

        if (flow === 'stay') {
          await submitStayKycPayoutIfPresent();
        }

        let listingId = loadWizardDraft(flow)?.listingId ?? null;
        if (user?.id) {
          const flowId = getWizardFlowId(flow);
          if (flowId) {
            const synced = await syncWizardDraftToServer(user.id, flow, flowId, 'review');
            listingId = synced.listingId ?? listingId;
          }
        }

        const session = snapshotSession(flow);
        await publishWizardSession(flow, session, listingId);

        clearWizardDraft(flow);
        clearFlowSessionStorage(flow);
        finishedRef.current = true;

        try {
          await refresh();
          await setViewMode('host');
        } catch {
          /* non-blocking */
        }

        showFeedback({
          variant: 'success',
          title: 'آگهی منتشر شد',
          message: `آگهی ${flowLabel} شما با موفقیت منتشر شد و در داشبورد میزبان قابل مشاهده است.`,
          onClose: goHome,
        });
      } catch (e) {
        showFeedback({
          variant: 'error',
          title: 'انتشار ناموفق بود',
          message:
            e instanceof Error
              ? e.message
              : 'متأسفانه انتشار انجام نشد. لطفاً اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
        });
      } finally {
        setPublishing(false);
      }
    },
    [flow, flowLabel, goHome, publishing, refresh, setViewMode, showFeedback, user?.id],
  );

  return { requestPublish, publishing: publishing || finishedRef.current };
}

/** KYC collects SHABA in sessionStorage; the listing publish API does not map it. */
async function submitStayKycPayoutIfPresent(): Promise<void> {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem('bh_kyc');
  } catch {
    return;
  }
  if (!raw) return;
  let parsed: { sheba?: unknown; accountHolder?: unknown };
  try {
    parsed = JSON.parse(raw) as { sheba?: unknown; accountHolder?: unknown };
  } catch {
    throw new Error('اطلاعات شبا نامعتبر است.');
  }
  const sheba = typeof parsed.sheba === 'string' ? parsed.sheba.trim() : '';
  const owner = typeof parsed.accountHolder === 'string' ? parsed.accountHolder.trim() : '';
  if (!sheba || !owner) {
    throw new Error('شماره شبا و نام صاحب حساب را وارد کنید.');
  }
  if (!validateIranSheba(sheba)) {
    throw new Error('شماره شبا معتبر نیست.');
  }
  await staysApi.updatePayoutProfile({
    shaba_number: sheba,
    shaba_owner_name: owner,
  });
}
