import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { IconHome, IconServices, IconSparkles, IconX } from '../design-system/icons';
import { BecomeStayHost } from '../becomeHost/BecomeStayHost';
import { BecomeExperienceHost } from '../becomeHost/BecomeExperienceHost';
import { BecomeServiceHost } from '../becomeHost/BecomeServiceHost';
import { BhIconSlot } from '../becomeHost/shared';
import { BhStaggerGrid, BH_MORPH, useBhTransition } from '../becomeHost/motion';
import { HostListingWizard } from './HostListingWizard';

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
      // Do not remove become-host-open here — child flows still need it while this
      // route exits under AnimatePresence. Shell / flow mounts own that class.
    };
  }, []);

  const close = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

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
          <BhStaggerGrid className="bh-chooser__grid bh-chooser__grid--3">
            <motion.div whileHover={{ y: -3, scale: 1.01 }} whileTap={{ scale: 0.985 }} transition={transition}>
              <Link to="/host/become/stay" className="bh-chooser__card">
                <BhIconSlot className="bh-chooser__card-icon">
                  <IconHome size={16} />
                </BhIconSlot>
                <strong>{m.nav.newHome}</strong>
                <span>ثبت اقامتگاه در چند گام ساده</span>
              </Link>
            </motion.div>
            <motion.div whileHover={{ y: -3, scale: 1.01 }} whileTap={{ scale: 0.985 }} transition={transition}>
              <Link to="/host/become/experience" className="bh-chooser__card">
                <BhIconSlot className="bh-chooser__card-icon">
                  <IconSparkles size={16} />
                </BhIconSlot>
                <strong>{m.nav.newExperience}</strong>
                <span>ایجاد تجربه برای مهمان‌ها</span>
              </Link>
            </motion.div>
            <motion.div whileHover={{ y: -3, scale: 1.01 }} whileTap={{ scale: 0.985 }} transition={transition}>
              <Link to="/host/become/service" className="bh-chooser__card">
                <BhIconSlot className="bh-chooser__card-icon">
                  <IconServices size={16} />
                </BhIconSlot>
                <strong>{m.nav.newService}</strong>
                <span>ارائه سرویس به مهمان‌ها</span>
              </Link>
            </motion.div>
          </BhStaggerGrid>
        </motion.div>
      </div>
    </HostGate>
  );
}

/** @deprecated use BecomeHostChooser — kept for older imports */
export function BecomeHostPage() {
  return <BecomeHostChooser />;
}

export function BecomeStayHostPage() {
  return (
    <HostGate>
      <BecomeStayHost />
    </HostGate>
  );
}

export function BecomeExperienceHostPage() {
  return (
    <HostGate>
      <BecomeExperienceHost />
    </HostGate>
  );
}

export function BecomeServiceHostPage() {
  return (
    <HostGate>
      <BecomeServiceHost />
    </HostGate>
  );
}

/** Legacy wizard only when draft/demo/step query is present; otherwise redirect to become-host. */
export function HostNewListingPage() {
  const [params] = useSearchParams();
  const keep =
    params.has('draftId') || params.has('demo') || params.has('step') || Boolean(params.get('draft'));
  if (keep) {
    return (
      <HostGate>
        <HostListingWizard />
      </HostGate>
    );
  }
  return <Navigate to="/host/become" replace />;
}
