import { useLocation } from 'react-router-dom';
import { FeaturePlaceholder } from '../components/FeaturePlaceholder';
import type { PlaceholderIcon } from '../config/placeholderFeatures';

function titleFromPath(pathname: string): string {
  const raw = pathname.replace(/^\//, '').trim();
  if (!raw) return 'Page';
  return raw
    .split('/')
    .filter(Boolean)
    .map((part) => part.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(' / ');
}

export function FeaturePlaceholderPage({
  featureKey,
  icon = 'default',
}: {
  featureKey?: string;
  icon?: PlaceholderIcon;
}) {
  const { pathname } = useLocation();
  const key = featureKey ?? titleFromPath(pathname);
  return <FeaturePlaceholder featureKey={key} icon={icon} />;
}
