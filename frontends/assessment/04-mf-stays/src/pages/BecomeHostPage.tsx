import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { IconHome, IconServices, IconSparkles, IconX } from '../design-system/icons';
import { BhIconSlot } from '../becomeHost/shared';
import { BhStaggerGrid, BH_MORPH, useBhTransition } from '../becomeHost/motion';
import {
  BECOME_HOST_ENTRY,
  createFlowId,
  experienceFlowPath,
  LegacyNewListingRedirect,
  serviceFlowPath,
  WizardResumeBanner,
} from '../components/becomeHost';

function HostGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { m } = useI18n();

  if (loading) {
    return (
      <div className="bh bh-gate" dir="rtl">
        <div className="bh-gate__spinner" aria-hidden />
        <p className="bh-gate__text">{m.detail.loading}</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signup?intent=host" replace />;
  }

  return <>{children}</>;
}

/**
 * /host/become — popup chooser (stay / experience / service).
 */
export function BecomeHostChooser() {
  const { m } = useI18n();
  const navigate = useNavigate();
  const transition = useBhTransition(BH_MORPH);

  useEffect(() => {
    document.body.classList.add('become-host-open');
    document.body.classList.add('become-host-chooser-lock');
    return () => {
      document.body.classList.remove('become-host-chooser-lock');
    };
  }, []);

  const close = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

  function startStay() {
    navigate(BECOME_HOST_ENTRY);
  }

  function startExperience() {
    navigate(experienceFlowPath(createFlowId(), 'category'));
  }

  function startService() {
    navigate(serviceFlowPath(createFlowId(), 'category'));
  }

  const options = [
    {
      key: 'home',
      icon: IconHome,
      title: m.nav.newHome,
      subtitle: 'ثبت اقامتگاه در چند گام ساده',
      onClick: startStay,
    },
    {
      key: 'experience',
      icon: IconSparkles,
      title: m.nav.newExperience,
      subtitle: 'ایجاد تجربه برای مهمان‌ها',
      onClick: startExperience,
    },
    {
      key: 'service',
      icon: IconServices,
      title: m.nav.newService,
      subtitle: 'ارائه سرویس به مهمان‌ها',
      onClick: startService,
    },
  ] as const;

  return (
    <HostGate>
      <div className="bh-chooser-overlay" dir="rtl" role="presentation" onClick={close}>
        <motion.div
          className="bh-chooser-popup"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bh-chooser-title"
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={transition}
        >
          <button type="button" className="bh-chooser-popup__close" onClick={close} aria-label="بستن">
            <IconX size={18} />
          </button>
          <h1 id="bh-chooser-title" className="bh-chooser__title">
            {m.nav.becomeHost}
          </h1>
          <p className="bh-chooser__lead">{m.becomeHost.modalBody}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
            <WizardResumeBanner flow="stay" />
            <WizardResumeBanner flow="experience" />
            <WizardResumeBanner flow="service" />
          </div>
          <BhStaggerGrid className="bh-chooser__grid bh-chooser__grid--3 bh-chooser__grid--match-host-type">
            {options.map(opt => {
              const Icon = opt.icon;
              return (
                <motion.div
                  key={opt.key}
                  whileHover={{ y: -3, scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  transition={transition}
                >
                  <button
                    type="button"
                    className="bh-chooser__card bh-chooser__card--lg"
                    onClick={opt.onClick}
                  >
                    <BhIconSlot className="bh-chooser__card-icon">
                      <Icon size={16} />
                    </BhIconSlot>
                    <strong>{opt.title}</strong>
                    <span>{opt.subtitle}</span>
                  </button>
                </motion.div>
              );
            })}
          </BhStaggerGrid>
          <style>{`
            .bh-chooser-popup:has(.bh-chooser__card--lg) {
              width: min(960px, 100%);
              max-height: min(92vh, 780px);
            }
            .bh-chooser__grid--match-host-type {
              gap: 24px !important;
            }
            @media (min-width: 640px) {
              .bh-chooser__grid--match-host-type.bh-chooser__grid--3 {
                grid-template-columns: 1fr 1fr 1fr;
              }
            }
            .bh-chooser__card--lg {
              box-sizing: border-box;
              width: 100%;
              height: auto !important;
              min-height: 0 !important;
              padding: 28px 24px !important;
              gap: 12px !important;
              border-radius: 16px !important;
              justify-content: center;
              align-items: center;
              font: inherit;
              cursor: pointer;
              appearance: none;
              -webkit-appearance: none;
            }
          `}</style>
        </motion.div>
      </div>
    </HostGate>
  );
}

/** @deprecated use BecomeHostChooser — kept for older imports */
export function BecomeHostPage() {
  return <BecomeHostChooser />;
}

/** Legacy URL — draftId resumes the current page-based wizard; other queries fall through to entry. */
export function HostNewListingPage() {
  const [params] = useSearchParams();
  const draftRaw = params.get('draftId') ?? params.get('draft');
  const draftId = draftRaw ? Number(draftRaw) : NaN;

  if (Number.isFinite(draftId) && draftId > 0) {
    return (
      <HostGate>
        <LegacyNewListingRedirect draftId={draftId} />
      </HostGate>
    );
  }

  return <Navigate to={BECOME_HOST_ENTRY} replace />;
}
