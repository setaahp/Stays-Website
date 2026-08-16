import type { ReactNode, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function WifiIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <path d="M5 12.5a11 11 0 0 1 14 0" {...stroke} />
      <path d="M8 15.5a6.5 6.5 0 0 1 8 0" {...stroke} />
      <path d="M11 18.5a2 2 0 0 1 2 0" {...stroke} />
      <circle cx="12" cy="20" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

function KitchenIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <path d="M6 11h8a3 3 0 0 1 0 6H6z" {...stroke} />
      <path d="M6 11V8a2 2 0 0 1 2-2h2" {...stroke} />
      <path d="M14 14h4.5a1.5 1.5 0 0 0 0-3H14" {...stroke} />
      <path d="M6 17v2" {...stroke} />
    </svg>
  );
}

function WasherIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <rect x="5" y="4" width="14" height="16" rx="2" {...stroke} />
      <circle cx="12" cy="13" r="4" {...stroke} />
      <circle cx="12" cy="13" r="1.25" fill="currentColor" stroke="none" />
      <path d="M8 7.5h.01" {...stroke} />
      <path d="M10.5 7.5h.01" {...stroke} />
    </svg>
  );
}

function AcIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <path d="M12 4v16" {...stroke} />
      <path d="M6.5 7.5 12 4l5.5 3.5" {...stroke} />
      <path d="M6.5 16.5 12 20l5.5-3.5" {...stroke} />
      <path d="M4 12h16" {...stroke} />
      <path d="M6.5 8.5 4 12l2.5 3.5" {...stroke} />
      <path d="M17.5 8.5 20 12l-2.5 3.5" {...stroke} />
    </svg>
  );
}

function ParkingIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <rect x="5" y="5" width="14" height="14" rx="2" {...stroke} />
      <path
        d="M10 8h2.2a2.2 2.2 0 0 1 0 4.4H10V8zm0 0v8"
        {...stroke}
      />
    </svg>
  );
}

function PoolIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <path d="M4 14c2 1 4 1 6 0s4-1 6 0 4 1 6 0" {...stroke} />
      <path d="M4 17c2 1 4 1 6 0s4-1 6 0 4 1 6 0" {...stroke} />
      <path d="M7 8V6a1 1 0 0 1 1-1h1" {...stroke} />
      <path d="M9 5v5" {...stroke} />
      <path d="M7 10h4" {...stroke} />
      <path d="M15 7.5h4v7a1.5 1.5 0 0 1-1.5 1.5H9.5" {...stroke} />
    </svg>
  );
}

function BreakfastIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <ellipse cx="12" cy="15" rx="7" ry="2.5" {...stroke} />
      <path d="M5 15h14" {...stroke} />
      <path d="M9.5 11.5a2.5 2.5 0 0 1 5 0" {...stroke} />
      <path d="M12 9V7.5" {...stroke} />
      <path d="M15.5 8.5h3a1 1 0 0 1 1 1v2.5" {...stroke} />
      <path d="M16.5 7.5V6" {...stroke} />
    </svg>
  );
}

function BeachIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <path d="M8 9l4-4 4 4" {...stroke} />
      <path d="M12 5v9" {...stroke} />
      <path d="M6 18c2-1 4-1 6 0s4 1 6 0" {...stroke} />
      <path d="M5 20h14" {...stroke} />
    </svg>
  );
}

function WorkspaceIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <rect x="4" y="11" width="16" height="3" rx="1" {...stroke} />
      <path d="M8 11V8a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3" {...stroke} />
      <path d="M10 14v3" {...stroke} />
      <path d="M14 14v3" {...stroke} />
      <rect x="9" y="6" width="6" height="4" rx="0.75" {...stroke} />
    </svg>
  );
}

function TvIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <rect x="4" y="6" width="16" height="11" rx="1.5" {...stroke} />
      <path d="M9 20h6" {...stroke} />
      <path d="M12 17v3" {...stroke} />
    </svg>
  );
}

function HeatingIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <path d="M12 4c0 3-4 4-4 8a4 4 0 0 0 8 0c0-4-4-5-4-8z" {...stroke} />
      <path d="M12 14v4" {...stroke} />
      <path d="M10 20h4" {...stroke} />
    </svg>
  );
}

function ElevatorIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <rect x="6" y="4" width="12" height="16" rx="1.5" {...stroke} />
      <path d="M12 8l-2 2.5h4L12 8z" {...stroke} />
      <path d="M12 16l2-2.5h-4L12 16z" {...stroke} />
      <path d="M9.5 7.5h.01" {...stroke} />
      <path d="M14.5 16.5h.01" {...stroke} />
    </svg>
  );
}

function DefaultIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <circle cx="12" cy="12" r="7" {...stroke} />
      <path d="M12 9v6" {...stroke} />
      <circle cx="12" cy="8" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

const ICON_MAP: Record<string, (props: IconProps) => ReactNode> = {
  wifi: WifiIcon,
  kitchen: KitchenIcon,
  washer: WasherIcon,
  ac: AcIcon,
  parking: ParkingIcon,
  pool: PoolIcon,
  breakfast: BreakfastIcon,
  beach_access: BeachIcon,
  workspace: WorkspaceIcon,
  tv: TvIcon,
  heating: HeatingIcon,
  elevator: ElevatorIcon,
};

const LABELS: Record<string, string> = {
  wifi: 'وای‌فای',
  kitchen: 'آشپزخانه',
  washer: 'ماشین لباسشویی',
  ac: 'سرمایش',
  parking: 'پارکینگ',
  pool: 'استخر',
  breakfast: 'صبحانه',
  beach_access: 'دسترسی به ساحل',
  workspace: 'فضای کار',
  tv: 'تلویزیون',
  heating: 'گرمایش',
  elevator: 'آسانسور',
  yard: 'حیاط',
  bbq: 'باربیکیو',
  barbecue: 'منقل / کباب‌پز',
  iranian_wc: 'سرویس ایرانی',
  western_wc: 'سرویس فرنگی',
  pets_allowed: 'حیوان خانگی مجاز',
};

type Props = {
  name: string;
  className?: string;
};

export function AmenityIcon({ name, className }: Props) {
  const key = name.toLowerCase();
  const Icon = ICON_MAP[key] ?? DefaultIcon;
  return (
    <span className={className ? `amenity-icon ${className}` : 'amenity-icon'} aria-hidden>
      <Icon />
    </span>
  );
}

export function amenityLabel(key: string): string {
  const normalized = key.toLowerCase();
  if (LABELS[normalized]) return LABELS[normalized];
  return key.replace(/_/g, ' ');
}
