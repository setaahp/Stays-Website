export type PlaceholderIcon =
  | 'messages'
  | 'notifications'
  | 'settings'
  | 'globe'
  | 'help'
  | 'gift'
  | 'users'
  | 'chart'
  | 'profile'
  | 'default';

export type PlaceholderFeature = {
  path: string;
  featureKey: string;
  icon: PlaceholderIcon;
};

/** No intentional placeholders — Airbnb parity routes are real pages now. */
export const PLACEHOLDER_FEATURES: PlaceholderFeature[] = [];
