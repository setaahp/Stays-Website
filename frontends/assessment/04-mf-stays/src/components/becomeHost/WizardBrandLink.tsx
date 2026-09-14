import { Link } from 'react-router-dom';
import { SabatMark } from '../SabatLogo';

type Props = {
  size?: number;
  className?: string;
  /** White mark for dark wizard headers (e.g. review publish screen). */
  onDark?: boolean;
};

/** Sabat mark linked to home — standard wizard header branding. */
export function WizardBrandLink({ size = 28, className, onDark }: Props) {
  return (
    <Link to="/" className={className} aria-label="ساباط — صفحه اصلی">
      <SabatMark
        size={size}
        className={onDark ? 'wizard-brand-link__mark wizard-brand-link__mark--on-dark' : 'wizard-brand-link__mark'}
      />
    </Link>
  );
}
