import type { ReactNode } from 'react';

type SkeletonProps = {
  rows?: number;
  className?: string;
};

export function LoadingSkeleton({ rows = 3, className = '' }: SkeletonProps) {
  return (
    <div className={`zw-skeleton ${className}`.trim()} aria-busy="true" aria-label="در حال بارگذاری">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="zw-skeleton__row" />
      ))}
    </div>
  );
}

type EmptyStateProps = {
  title?: string;
  message?: string;
  action?: ReactNode;
};

export function EmptyState({
  title = 'چیزی اینجا نیست',
  message = 'هنوز موردی برای نمایش وجود ندارد.',
  action,
}: EmptyStateProps) {
  return (
    <div className="zw-page-state zw-page-state--empty">
      <div className="zw-page-state__icon" aria-hidden>
        <svg viewBox="0 0 48 48" width="40" height="40" fill="none">
          <circle cx="22" cy="22" r="12" stroke="currentColor" strokeWidth="2.2" />
          <path d="M31 31l9 9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
      <h2>{title}</h2>
      <p className="muted">{message}</p>
      {action}
    </div>
  );
}

type ErrorStateProps = {
  title?: string;
  message?: string;
  onRetry?: () => void;
};

export function ErrorState({
  title = 'خطا در بارگذاری',
  message = 'لطفاً دوباره تلاش کن.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="zw-page-state zw-page-state--error">
      <h2>{title}</h2>
      <p className="error">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
          تلاش دوباره
        </button>
      )}
    </div>
  );
}
