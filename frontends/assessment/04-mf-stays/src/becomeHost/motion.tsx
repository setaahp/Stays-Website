import { Children, isValidElement, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Transition, type Variants } from 'framer-motion';
import { ListingPhoto } from '../components/ListingPhoto';

/** Soft morph between full-screen steps. */
export const BH_MORPH: Transition = {
  duration: 0.48,
  ease: [0.22, 1, 0.36, 1],
};

export const BH_QUICK: Transition = {
  duration: 0.32,
  ease: [0.33, 1, 0.68, 1],
};

export const BH_LAYOUT: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 34,
  mass: 0.85,
};

export const BH_SELECT: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 36,
  mass: 0.7,
};

export function useBhTransition(base: Transition = BH_MORPH): Transition {
  const reduce = useReducedMotion();
  return reduce ? { duration: 0 } : base;
}

const stepVariants: Variants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 36 : -36,
    scale: 0.985,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -28 : 28,
    scale: 0.99,
    position: 'absolute' as const,
    insetInline: 0,
    top: 0,
    width: '100%',
    pointerEvents: 'none' as const,
  }),
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 },
};

type StepPanelProps = {
  stepKey: string | number;
  direction?: number;
  className?: string;
  children: ReactNode;
};

/** Overlapping step morph — no blank wait between screens. */
export function BhStepPanel({ stepKey, direction = 1, className, children }: StepPanelProps) {
  const transition = useBhTransition(BH_MORPH);
  return (
    <div className="bh-step-stage">
      <AnimatePresence mode="sync" custom={direction} initial={false}>
        <motion.div
          key={stepKey}
          className={`bh-step-stage__panel${className ? ` ${className}` : ''}`}
          custom={direction}
          variants={stepVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={transition}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

type StaggerGridProps = {
  className?: string;
  children: ReactNode;
};

/** Stagger children so option cards cascade in. */
export function BhStaggerGrid({ className, children }: StaggerGridProps) {
  const transition = useBhTransition(BH_QUICK);
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.035, delayChildren: 0.02 } },
      }}
    >
      {Children.map(children, (child, i) => {
        if (!child) return null;
        const key = isValidElement(child) && child.key != null ? String(child.key) : String(i);
        return (
          <motion.div key={key} variants={cardVariants} transition={transition} layout>
            {child}
          </motion.div>
        );
      })}
    </motion.div>
  );
}

type OptionCardProps = {
  selected: boolean;
  onClick: () => void;
  compact?: boolean;
  group: string;
  children: ReactNode;
  className?: string;
};

/** Selectable card with shared layout highlight that visibly slides between options. */
export function BhOptionCard({ selected, onClick, compact, group, children, className }: OptionCardProps) {
  const layoutT = useBhTransition(BH_SELECT);
  const morphT = useBhTransition(BH_QUICK);
  return (
    <motion.button
      type="button"
      layout
      onClick={onClick}
      className={`bh-option${compact ? ' bh-option--compact' : ''}${selected ? ' is-selected' : ''}${className ? ` ${className}` : ''}`}
      whileHover={selected ? undefined : { scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.985 }}
      animate={{
        scale: selected ? 1.03 : 1,
        y: selected ? -2 : 0,
      }}
      transition={morphT}
      style={{ width: '100%' }}
    >
      <AnimatePresence>
        {selected ? (
          <motion.span
            layoutId={`bh-sel-${group}`}
            className="bh-option__glow"
            transition={layoutT}
          />
        ) : null}
      </AnimatePresence>
      <span className="bh-option__body">{children}</span>
    </motion.button>
  );
}

type ChoiceProps = {
  label: string;
  selected: boolean;
  onClick: () => void;
  sub?: string;
  group: string;
};

export function BhBigChoice({ label, selected, onClick, sub, group }: ChoiceProps) {
  const layoutT = useBhTransition(BH_SELECT);
  const morphT = useBhTransition(BH_QUICK);
  return (
    <motion.button
      type="button"
      layout
      onClick={onClick}
      className={`bh-choice${selected ? ' is-selected' : ''}`}
      whileHover={selected ? undefined : { scale: 1.015, y: -1 }}
      whileTap={{ scale: 0.985 }}
      animate={{ scale: selected ? 1.02 : 1 }}
      transition={morphT}
    >
      <AnimatePresence>
        {selected ? (
          <motion.span
            layoutId={`bh-choice-${group}`}
            className="bh-option__glow"
            transition={layoutT}
          />
        ) : null}
      </AnimatePresence>
      <span className="bh-option__body">
        {label}
        {sub ? <div className="bh-choice__sub">{sub}</div> : null}
      </span>
    </motion.button>
  );
}

type PhotoProps = {
  url: string;
  name: string;
  cover?: boolean;
  onRemove: () => void;
  removeLabel?: string;
  RemoveIcon: ReactNode;
  style?: CSSProperties;
};

export function BhPhotoThumb({
  url,
  name,
  cover,
  onRemove,
  removeLabel = 'حذف',
  RemoveIcon,
  style,
}: PhotoProps) {
  const layoutT = useBhTransition(BH_LAYOUT);
  return (
    <motion.div
      layout
      className="bh-photo"
      style={style}
      initial={{ opacity: 0, scale: 0.88 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, y: 8 }}
      transition={layoutT}
    >
      <ListingPhoto src={url} alt={name} />
      {cover ? <span className="bh-photo__badge">اصلی</span> : null}
      <button type="button" className="bh-photo__remove" onClick={onRemove} aria-label={removeLabel}>
        {RemoveIcon}
      </button>
    </motion.div>
  );
}

type FadeProps = {
  showKey: string | number;
  className?: string;
  children: ReactNode;
};

export function BhCrossfade({ showKey, className, children }: FadeProps) {
  const t = useBhTransition(BH_QUICK);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={showKey}
        className={className}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={t}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

type StepMetaProps = {
  current: number;
  total: number;
  className?: string;
};

/** Compact “مرحله X از Y” with a single soft progress line. */
export function BhStepMeta({ current, total, className }: StepMetaProps) {
  const t = useBhTransition(BH_MORPH);
  const safeTotal = Math.max(1, total);
  const safeCurrent = Math.min(Math.max(1, current), safeTotal);
  const pct = (safeCurrent / safeTotal) * 100;

  return (
    <div className={`bh-step-meta${className ? ` ${className}` : ''}`}>
      <BhCrossfade showKey={`${safeCurrent}-${safeTotal}`} className="bh-step-meta__label">
        <p>
          مرحله {safeCurrent.toLocaleString('fa-IR')} از {safeTotal.toLocaleString('fa-IR')}
        </p>
      </BhCrossfade>
      <div className="bh-step-meta__track">
        <motion.div
          className="bh-step-meta__fill"
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={t}
        />
      </div>
    </div>
  );
}

type ModalProps = {
  open: boolean;
  children: ReactNode;
};

export function BhModalShell({ open, children }: ModalProps) {
  const t = useBhTransition(BH_MORPH);
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="bh-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={t}
        >
          <motion.div
            className="bh-modal"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={t}
          >
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
