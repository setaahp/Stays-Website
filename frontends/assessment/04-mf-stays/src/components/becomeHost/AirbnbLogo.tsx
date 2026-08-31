type AirbnbLogoProps = {
  size?: number;
  variant?: 'filled' | 'outline';
  className?: string;
};

export function AirbnbLogo({ size = 28, variant = 'filled', className }: AirbnbLogoProps) {
  const path =
    'M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
    >
      <path
        d={path}
        fill={variant === 'filled' ? '#FF385C' : 'none'}
        stroke={variant === 'outline' ? '#FFFFFF' : undefined}
        strokeWidth={variant === 'outline' ? 1.8 : undefined}
      />
    </svg>
  );
}
