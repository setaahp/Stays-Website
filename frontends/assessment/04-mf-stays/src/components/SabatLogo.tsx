import { Link } from 'react-router-dom';

type Props = {
  /** All variants use the Sabat mark (arch + sun) */
  variant?: 'mark' | 'full' | 'hero' | 'landing';
  to?: string;
  className?: string;
  /** @deprecated */
  wordmark?: boolean;
};

const MARK_SRC = `${import.meta.env.BASE_URL}brand/sabat-mark.png`;

type ImgProps = {
  className?: string;
  size?: number;
  alt?: string;
};

function BrandImg({ className, size = 48, alt = '' }: ImgProps) {
  const sizedByCss = Boolean(
    className && /sabat-landing__logo|sabat-landing__mark|site-logo__img|site-logo__full/.test(className),
  );
  return (
    <img
      className={className}
      src={MARK_SRC}
      width={size}
      height={size}
      alt={alt}
      draggable={false}
      style={
        sizedByCss
          ? { height: 'auto', objectFit: 'contain', display: 'block' }
          : { width: size, height: 'auto', objectFit: 'contain', display: 'block' }
      }
    />
  );
}

/** Sabat mark (arch + sun + hill + dot) */
export function SabatMark({ className, size = 48 }: { className?: string; size?: number }) {
  return <BrandImg className={className} size={size} alt="" />;
}

/** Same mark — kept for existing call sites */
export function SabatWordmark({ className, size = 120 }: { className?: string; size?: number }) {
  return <BrandImg className={className} size={size} alt="ساباط" />;
}

export function SabatLogo({ variant = 'full', to = '/', className = '' }: Props) {
  if (variant === 'hero' || variant === 'landing') {
    return (
      <div className={`sabat-logo-landing ${className}`.trim()} aria-hidden={variant === 'hero'}>
        <SabatWordmark className="sabat-landing__logo" size={variant === 'landing' ? 120 : 140} />
      </div>
    );
  }

  const inner =
    variant === 'mark' ? (
      <SabatMark className="site-logo__img site-logo__img--mark" size={36} />
    ) : (
      <SabatMark className="site-logo__img site-logo__full" size={48} />
    );

  if (to) {
    return (
      <Link to={to} className={`site-logo site-logo--${variant} ${className}`.trim()} aria-label="ساباط — صفحه اصلی">
        {inner}
      </Link>
    );
  }

  return <div className={`site-logo site-logo--${variant} ${className}`.trim()}>{inner}</div>;
}
