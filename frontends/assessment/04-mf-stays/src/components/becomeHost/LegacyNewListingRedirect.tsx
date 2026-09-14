import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { staysApi } from '../../api/client';
import {
  parseWizardDraftsFromListings,
  type WizardFlowKind,
} from '../../becomeHost/wizardApiAdapter';
import { BECOME_HOST_ENTRY } from './flowRoutes';
import {
  restoreWizardSessionSnapshot,
  resumePathFromServerDraft,
  type WizardFlow,
} from './wizardDraft';

type Props = {
  draftId: number;
};

const FLOW_ORDER: WizardFlowKind[] = ['stay', 'service', 'experience'];

function fallbackEntry(offeringType: string | undefined): string {
  if (offeringType === 'experience') return '/experiences/become-a-host';
  if (offeringType === 'service') return '/services/become-a-host';
  return BECOME_HOST_ENTRY;
}

/** Redirect legacy /host/new-listing?draftId=… links into the current page-based wizard. */
export function LegacyNewListingRedirect({ draftId }: Props) {
  const [target, setTarget] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const res = await staysApi.getListing(draftId);
        const listing = res.data;
        if (cancelled) return;

        for (const flow of FLOW_ORDER) {
          const summaries = parseWizardDraftsFromListings(flow, [listing]);
          const summary = summaries[0];
          if (!summary) continue;

          restoreWizardSessionSnapshot(
            flow as WizardFlow,
            summary.flowId,
            summary.step,
            summary.session,
            summary.listingId,
          );
          setTarget(resumePathFromServerDraft(flow, summary.flowId, summary.step));
          return;
        }

        setTarget(fallbackEntry(listing.offering_type));
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [draftId]);

  if (failed) {
    return <Navigate to={BECOME_HOST_ENTRY} replace />;
  }

  if (!target) {
    return (
      <div className="wizard-redirect-loading" dir="rtl" style={{ padding: '48px 24px', textAlign: 'center' }}>
        <p className="muted">در حال باز کردن پیش‌نویس…</p>
      </div>
    );
  }

  return <Navigate to={target} replace />;
}
