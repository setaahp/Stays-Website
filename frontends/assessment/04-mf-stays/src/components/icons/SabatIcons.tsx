/** Custom Sabat icon set — soft organic strokes inspired by leaf, sun, mountain, water, arch */

import type { ReactNode } from 'react';

type IconProps = {
  size?: number;
  className?: string;
  title?: string;
};

function Base({ size = 24, className, title, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export function IconLeaf(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M14 30c6-14 16-18 22-20-1 10-4 20-14 26-4 2-8 1-8-6z" />
      <path d="M18 28c4-4 9-7 14-9" />
    </Base>
  );
}

export function IconSun(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="24" cy="24" r="7" />
      <path d="M24 8v4M24 36v4M8 24h4M36 24h4M12.5 12.5l2.8 2.8M32.7 32.7l2.8 2.8M35.5 12.5l-2.8 2.8M15.3 32.7l-2.8 2.8" />
    </Base>
  );
}

export function IconMountain(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6 36l12-18 7 10 5-7 12 15" />
      <path d="M18 28l4-3 5 5" />
    </Base>
  );
}

export function IconWater(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M18 10c0 8-3 12-3 20" />
      <path d="M24 12c0 9-2 13-2 22" />
      <path d="M30 10c0 8 2 13 2 20" />
      <path d="M12 34c4 3 8 3 12 0s8-3 12 0" />
    </Base>
  );
}

export function IconArch(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M10 40V22c0-9 6.2-14 14-14s14 5 14 14v18" />
      <path d="M16 40V24c0-5.5 3.4-8.5 8-8.5s8 3 8 8.5v16" />
    </Base>
  );
}

export function IconNature(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M24 38V22" />
      <path d="M24 28c-6-2-9-7-9-12 7 0 11 4 12 9 2-5 6-9 12-9 0 6-4 11-10 13" />
    </Base>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="22" cy="22" r="9" />
      <path d="M29 29l9 9" />
      <path d="M18 22c1.5-2 4-3.2 6.5-3" opacity="0.5" />
    </Base>
  );
}

export function IconHome(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M8 22.5 24 10l16 12.5" />
      <path d="M14 21v15a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V21" />
      <path d="M20 38V28h8v10" />
    </Base>
  );
}
