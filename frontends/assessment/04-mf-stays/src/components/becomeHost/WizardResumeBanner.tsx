import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchWizardDraftsForFlow, type ServerWizardDraftSummary } from '../../becomeHost/wizardApiAdapter';
import { useAuth } from '../../context/AuthContext';
import {
  loadWizardDraft,
  restoreWizardDraft,
  restoreWizardSessionSnapshot,
  resumePathFromDraft,
  resumePathFromServerDraft,
  wizardDraftLabel,
  type WizardFlow,
} from './wizardDraft';

type Props = {
  flow: WizardFlow;
  className?: string;
};

export function WizardResumeBanner({ flow, className }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [serverDraft, setServerDraft] = useState<ServerWizardDraftSummary | null>(null);
  const [loading, setLoading] = useState(Boolean(user?.id));

  useEffect(() => {
    if (!user?.id) {
      setServerDraft(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void fetchWizardDraftsForFlow(flow)
      .then((drafts) => {
        if (!cancelled) setServerDraft(drafts[0] ?? null);
      })
      .catch(() => {
        if (!cancelled) setServerDraft(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, flow]);

  const localDraft = !user?.id ? loadWizardDraft(flow) : null;
  const draftTitle =
    serverDraft?.displayTitle ||
    (localDraft ? wizardDraftLabel(flow) : null);

  if (loading) return null;
  if (!serverDraft && !localDraft) return null;

  function handleResume() {
    if (serverDraft) {
      restoreWizardSessionSnapshot(
        flow,
        serverDraft.flowId,
        serverDraft.step,
        serverDraft.session,
        serverDraft.listingId,
      );
      navigate(resumePathFromServerDraft(flow, serverDraft.flowId, serverDraft.step));
      return;
    }
    const restored = restoreWizardDraft(flow);
    if (!restored) return;
    navigate(resumePathFromDraft(restored));
  }

  return (
    <div
      className={className}
      style={{
        marginTop: 24,
        padding: '16px 20px',
        borderRadius: 12,
        border: '1px solid #DDD',
        backgroundColor: '#F7F7F7',
        maxWidth: 440,
        marginLeft: 'auto',
        marginRight: 'auto',
        textAlign: 'right',
      }}
    >
      <p style={{ margin: '0 0 12px', fontSize: 15, color: '#222', lineHeight: 1.5 }}>
        {serverDraft ? (
          <>
            پیش‌نویس {wizardDraftLabel(flow)} «{draftTitle}» در حساب شما ذخیره شده است. ادامه
            می‌دهید؟
          </>
        ) : (
          <>پیش‌نویس {wizardDraftLabel(flow)} شما روی این دستگاه ذخیره شده است. ادامه می‌دهید؟</>
        )}
      </p>
      <button
        type="button"
        onClick={handleResume}
        style={{
          backgroundColor: '#222',
          color: '#FFF',
          border: 'none',
          borderRadius: 8,
          padding: '10px 18px',
          fontSize: 14,
          fontWeight: 600,
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        ادامه ثبت
      </button>
    </div>
  );
}
