import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { PlaceholderIcon } from '../config/placeholderFeatures';
import { useI18n } from '../i18n/LocaleContext';

type Props = {
  featureKey: string;
  icon?: PlaceholderIcon;
};

function PlaceholderIconSvg({ name }: { name: PlaceholderIcon }) {
  const common = { viewBox: '0 0 24 24', width: 48, height: 48, fill: 'none', stroke: 'currentColor', strokeWidth: 1.75 };
  switch (name) {
    case 'messages':
      return (
        <svg {...common} aria-hidden>
          <path d="M4 6h16v10H8l-4 4V6z" strokeLinejoin="round" />
        </svg>
      );
    case 'notifications':
      return (
        <svg {...common} aria-hidden>
          <path d="M12 3a5 5 0 0 1 5 5v3l2 3H5l2-3V8a5 5 0 0 1 5-5z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common} aria-hidden>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      );
    case 'globe':
      return (
        <svg {...common} aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      );
    case 'help':
      return (
        <svg {...common} aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-.8.7-1.7 1.2-1.7 2.2" />
          <circle cx="12" cy="17" r="0.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'gift':
      return (
        <svg {...common} aria-hidden>
          <rect x="4" y="10" width="16" height="10" rx="1" />
          <path d="M12 10V20M4 10h16M12 10c-2-2-4-1-4-3s2-2 4 0 4-2 4 0-2-1-4-3" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common} aria-hidden>
          <circle cx="9" cy="8" r="3" />
          <circle cx="17" cy="10" r="2.5" />
          <path d="M3 20c0-3 3-5 6-5s6 2 6 5M14 20c0-2 2-3.5 4-3.5" />
        </svg>
      );
    case 'chart':
      return (
        <svg {...common} aria-hidden>
          <path d="M4 19V5M4 19h16" />
          <path d="M8 15V11M12 15V7M16 15v-5" strokeLinecap="round" />
        </svg>
      );
    case 'profile':
      return (
        <svg {...common} aria-hidden>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20c0-3.5 3.5-6 7-6s7 2.5 7 6" />
        </svg>
      );
    default:
      return (
        <svg {...common} aria-hidden>
          <path d="M12 8v4l3 2" />
          <circle cx="12" cy="12" r="9" />
        </svg>
      );
  }
}

export function FeaturePlaceholder({ featureKey, icon = 'default' }: Props) {
  const { m } = useI18n();
  useEffect(() => {
    console.log(`Log: Feature [${featureKey}] is currently under development and planned for V2 update.`);
  }, [featureKey]);

  return (
    <div className="container page feature-placeholder">
      <div className="feature-placeholder__card">
        <div className="feature-placeholder__icon" aria-hidden>
          <PlaceholderIconSvg name={icon} />
        </div>
        <h1 className="feature-placeholder__title">{m.placeholder.title}</h1>
        <p className="feature-placeholder__subtitle muted">{featureKey}</p>
        <p className="feature-placeholder__body">
          {m.placeholder.body}
        </p>
        <Link to="/" className="btn btn-outline">
          {m.placeholder.backHome}
        </Link>
      </div>
    </div>
  );
}
