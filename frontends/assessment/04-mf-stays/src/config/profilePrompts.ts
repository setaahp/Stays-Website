import type { IconName } from '../design-system/icons';

/** Stable keys for `users.profile_prompts` JSONB (Airbnb-style bio prompts). */
export const PROFILE_PROMPT_KEYS = [
  'my_work',
  'dream_destination',
  'useless_skill',
  'pets',
  'decade_born',
  'school',
  'spend_too_much_time',
  'fun_fact',
  'favorite_song_hs',
  'biography_title',
  'languages',
  'obsessed_with',
] as const;

export type ProfilePromptKey = (typeof PROFILE_PROMPT_KEYS)[number];

export type ProfilePromptDef = {
  key: ProfilePromptKey;
  icon: IconName;
};

export const PROFILE_PROMPT_DEFS: ProfilePromptDef[] = [
  { key: 'my_work', icon: 'briefcase' },
  { key: 'dream_destination', icon: 'mapPin' },
  { key: 'useless_skill', icon: 'sparkles' },
  { key: 'pets', icon: 'paw' },
  { key: 'decade_born', icon: 'cake' },
  { key: 'school', icon: 'graduation' },
  { key: 'spend_too_much_time', icon: 'clock' },
  { key: 'fun_fact', icon: 'lightbulb' },
  { key: 'favorite_song_hs', icon: 'music' },
  { key: 'biography_title', icon: 'book' },
  { key: 'languages', icon: 'languages' },
  { key: 'obsessed_with', icon: 'heart' },
];
