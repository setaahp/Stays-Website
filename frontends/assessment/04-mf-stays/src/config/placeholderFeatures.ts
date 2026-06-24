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

/** Routes that intentionally show the V2 placeholder instead of full UI. */
export const PLACEHOLDER_FEATURES: PlaceholderFeature[] = [
  { path: '/messages', featureKey: 'Messages', icon: 'messages' },
  { path: '/notifications', featureKey: 'Notifications', icon: 'notifications' },
  { path: '/account/settings', featureKey: 'Account Settings', icon: 'settings' },
  { path: '/account/languages', featureKey: 'Languages & Currency', icon: 'globe' },
  { path: '/help', featureKey: 'Help Center', icon: 'help' },
  { path: '/host/refer', featureKey: 'Refer a Host', icon: 'users' },
  { path: '/host/cohost', featureKey: 'Find a Co-host', icon: 'users' },
  { path: '/gift-cards', featureKey: 'Gift Cards', icon: 'gift' },
  { path: '/profile/edit', featureKey: 'Profile Edit', icon: 'profile' },
  { path: '/host/earnings', featureKey: 'Host Financial Analytics', icon: 'chart' },
];
