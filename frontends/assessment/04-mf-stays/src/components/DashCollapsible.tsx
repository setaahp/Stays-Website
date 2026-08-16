import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { SEARCH_BAR_MORPH_TRANSITION } from './SearchBar';
import { IconChevronDown } from '../design-system/icons';

type Props = {
  id: string;
  title: string;
  lead?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  /** Extra controls shown next to the chevron when open (e.g. “view all”). */
  trailing?: ReactNode;
};

/** Accordion section for host dashboard — height/opacity morph via SEARCH_BAR_MORPH_TRANSITION. */
export function DashCollapsible({ id, title, lead, open, onToggle, children, trailing }: Props) {
  const panelId = `${id}-panel`;
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion ? { duration: 0 } : SEARCH_BAR_MORPH_TRANSITION;

  return (
    <section className={`zw-dash-collapse${open ? ' is-open' : ''}`} aria-labelledby={`${id}-title`}>
      <div className="zw-dash-collapse__head">
        <button
          type="button"
          className="zw-dash-collapse__trigger"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <span className="zw-dash-collapse__titles">
            <h2 id={`${id}-title`}>{title}</h2>
            {lead ? <p className="zw-dash-collapse__lead">{lead}</p> : null}
          </span>
          <IconChevronDown size={20} className="zw-dash-collapse__chevron" />
        </button>
        <AnimatePresence initial={false}>
          {trailing && open ? (
            <motion.div
              key="trailing"
              className="zw-dash-collapse__trailing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition}
            >
              {trailing}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="panel"
            id={panelId}
            className="zw-dash-collapse__panel-motion"
            role="region"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={transition}
          >
            <div className="zw-dash-collapse__panel">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
