import { SabatMark } from '../SabatLogo';

type Props = {
  size?: number;
  variant?: 'filled' | 'outline';
  className?: string;
};

/** @deprecated Use WizardBrandLink or SabatMark — kept for older imports. */
export function AirbnbLogo({ size = 28, className }: Props) {
  return <SabatMark size={size} className={className} />;
}
