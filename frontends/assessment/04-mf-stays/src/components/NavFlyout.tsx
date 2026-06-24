import type { ReactNode } from 'react';

type Props = {
  label: string;
  children: ReactNode;
  badge?: boolean;
};

/** Compact nav pill — links expand horizontally on hover. */
export function NavFlyout({ label, children, badge }: Props) {
  return (
    <div className="nav-flyout">
      <span className="nav-flyout__trigger">
        {label}
        {badge ? <span className="site-nav__dot site-nav__dot--trigger" aria-hidden /> : null}
      </span>
      <div className="nav-flyout__divider" aria-hidden />
      <div className="nav-flyout__panel" role="menu">
        {children}
      </div>
    </div>
  );
}
