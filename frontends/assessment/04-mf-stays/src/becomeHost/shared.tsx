import { useCallback, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IconChevronDown,
  IconChevronUp,
  IconCheck,
  IconMinus,
  IconPlus,
  IconParty,
  type IconProps,
} from '../design-system/icons';
import { BH_QUICK, useBhTransition } from './motion';
import type { ComponentType } from 'react';

export type IconComp = ComponentType<IconProps>;

/** Sync lock + pending UI so a second click cannot start another publish. */
export function usePublishGuard() {
  const [publishing, setPublishing] = useState(false);
  const lockRef = useRef(false);

  const runPublish = useCallback(async (fn: () => Promise<void>) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setPublishing(true);
    try {
      await fn();
    } finally {
      lockRef.current = false;
      setPublishing(false);
    }
  }, []);

  return { publishing, runPublish };
}

export function BhStepError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="bh-field__error" role="alert" style={{ marginTop: 12, textAlign: 'center' }}>
      {children}
    </p>
  );
}

/** RTL price field: تومان on the right, value right-aligned, steppers flush left. */
export function BhPriceInput({
  value,
  onChange,
  placeholder = '۰',
  unit = 'تومان',
  className = '',
  size = 'md',
  embedded = false,
  invalid = false,
  min = 0,
  step = 1,
}: {
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  unit?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Sit inside a parent card — no outer border/padding. */
  embedded?: boolean;
  invalid?: boolean;
  min?: number;
  step?: number;
}) {
  const num = typeof value === 'number' ? value : Number(value);
  const bump = (delta: number) => {
    const base = Number.isFinite(num) ? num : min;
    const next = Math.max(min, base + delta);
    onChange(String(next));
  };

  return (
    <div
      className={`bh-price-input bh-price-input--${size}${embedded ? ' bh-price-input--embedded' : ''}${invalid ? ' is-invalid' : ''}${className ? ` ${className}` : ''}`}
      dir="rtl"
    >
      <span className="bh-price-input__unit">{unit}</span>
      <input
        type="number"
        className="bh-price-input__field"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        min={min}
        step={step}
        inputMode="numeric"
      />
      <div className="bh-price-input__spinners" aria-hidden={false}>
        <button
          type="button"
          className="bh-price-input__spin"
          tabIndex={-1}
          aria-label="افزایش"
          onClick={() => bump(step)}
        >
          <IconChevronUp size={14} />
        </button>
        <button
          type="button"
          className="bh-price-input__spin"
          tabIndex={-1}
          aria-label="کاهش"
          onClick={() => bump(-step)}
        >
          <IconChevronDown size={14} />
        </button>
      </div>
    </div>
  );
}

/** Fixed box so all tile icons share the same footprint (no tall/short mismatch). */
export function BhIconSlot({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={`bh-ico${className ? ` ${className}` : ''}`}>{children}</span>;
}

export function BhBrandMark({ name, to = '/' }: { name: string; to?: string }) {
  return (
    <Link to={to} className="bh-brand">
      <span className="bh-brand__mark">س</span>
      <span className="bh-brand__name">{name}</span>
    </Link>
  );
}

export function BhField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  error,
  required,
  onBlur,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  error?: string;
  required?: boolean;
  onBlur?: () => void;
}) {
  const invalid = Boolean(error);
  return (
    <label className={`bh-field bh-mb-4${invalid ? ' is-invalid' : ''}`}>
      <span className="bh-field__label">
        {label}
        {required ? <span aria-hidden> *</span> : null}
      </span>
      <input
        type={type}
        className={`bh-field__input${invalid ? ' is-invalid' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        aria-invalid={invalid}
        aria-required={required || undefined}
      />
      {error ? (
        <span className="bh-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function BhStepper({
  label,
  value,
  onChange,
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
}) {
  return (
    <div className="bh-stepper">
      <span className="bh-stepper__label">{label}</span>
      <div className="bh-stepper__controls">
        <button
          type="button"
          className="bh-btn bh-btn--icon"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label="کاهش"
        >
          <IconMinus size={16} />
        </button>
        <span className="bh-stepper__value">{value}</span>
        <button type="button" className="bh-btn bh-btn--icon" onClick={() => onChange(value + 1)} aria-label="افزایش">
          <IconPlus size={16} />
        </button>
      </div>
    </div>
  );
}

export function BhBigChoice({
  label,
  sub,
  selected,
  onClick,
}: {
  label: string;
  sub?: string;
  selected: boolean;
  onClick: () => void;
}) {
  const t = useBhTransition(BH_QUICK);
  return (
    <motion.button
      type="button"
      className={`bh-choice${selected ? ' is-selected' : ''}`}
      onClick={onClick}
      whileTap={{ scale: 0.985 }}
      transition={t}
    >
      <span className="bh-choice__label">
        {label}
        {sub ? <div className="bh-choice__sub">{sub}</div> : null}
      </span>
      {selected ? (
        <span className="bh-choice__check" aria-hidden>
          <IconCheck size={12} />
        </span>
      ) : null}
    </motion.button>
  );
}

export function BhToggleRow({
  title,
  desc,
  checked,
  onToggle,
}: {
  title: string;
  desc?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button type="button" className={`bh-toggle${checked ? ' is-on' : ''}`} onClick={onToggle}>
      <div>
        <p className="bh-toggle__title">{title}</p>
        {desc ? <p className="bh-toggle__desc">{desc}</p> : null}
      </div>
      <div className="bh-toggle__switch">
        <div className="bh-toggle__knob" />
      </div>
    </button>
  );
}

export function BhSuccess({
  title,
  lead,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  lead: ReactNode;
  primaryLabel?: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <div className="bh-success" dir="rtl">
      <div className="bh-success__card">
        <div className="bh-success__icon">
          <IconParty size={32} />
        </div>
        <h2 className="bh-success__title">{title}</h2>
        <p className="bh-success__lead">{lead}</p>
        {primaryLabel && onPrimary ? (
          <button type="button" className="bh-btn bh-btn--primary" style={{ width: '100%' }} onClick={onPrimary}>
            {primaryLabel}
          </button>
        ) : null}
        {secondaryLabel && onSecondary ? (
          <button type="button" className="bh-btn bh-btn--ghost bh-mt-2" style={{ width: '100%' }} onClick={onSecondary}>
            {secondaryLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export { BhStepMeta } from './motion';
