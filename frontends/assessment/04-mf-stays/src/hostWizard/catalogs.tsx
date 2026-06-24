import type { ReactNode } from 'react';

export type CatalogActivity = { id: string; label: string };
export type CatalogCategory = {
  id: string;
  label: string;
  hint: string;
  icon: ReactNode;
  activities: CatalogActivity[];
};

function MIcon({ children }: { children: ReactNode }) {
  return (
    <span className="host-wizard-card__icon host-wizard-card__icon--material" aria-hidden>
      <svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor">
        {children}
      </svg>
    </span>
  );
}

export const EXPERIENCE_CATALOG: CatalogCategory[] = [
  {
    id: 'cooking',
    label: 'Cooking & food',
    hint: 'Classes, tastings, and kitchen experiences',
    icon: (
      <MIcon>
        <path d="M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z" />
      </MIcon>
    ),
    activities: [
      { id: 'persian_dinner', label: 'Persian dinner class' },
      { id: 'bread_baking', label: 'Traditional bread baking' },
      { id: 'street_food', label: 'Street food walk' },
      { id: 'home_cooking', label: 'Cook in a local home' },
    ],
  },
  {
    id: 'pottery',
    label: 'Pottery & crafts',
    hint: 'Hands-on art and traditional crafts',
    icon: (
      <MIcon>
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
      </MIcon>
    ),
    activities: [
      { id: 'wheel_throwing', label: 'Wheel throwing intro' },
      { id: 'glazing', label: 'Glazing workshop' },
      { id: 'miniature', label: 'Miniature painting' },
      { id: 'calligraphy', label: 'Persian calligraphy' },
    ],
  },
  {
    id: 'lecture',
    label: 'Talks & workshops',
    hint: 'Storytelling, history, and skill sessions',
    icon: (
      <MIcon>
        <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12zM7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z" />
      </MIcon>
    ),
    activities: [
      { id: 'history_talk', label: 'Local history talk' },
      { id: 'storytelling', label: 'Storytelling evening' },
      { id: 'startup_mentor', label: 'Startup mentoring session' },
      { id: 'language_exchange', label: 'Language exchange' },
    ],
  },
  {
    id: 'outdoor',
    label: 'Outdoor & nature',
    hint: 'Hikes, parks, and adventure',
    icon: (
      <MIcon>
        <path d="M14 6l-3.75 5 2.85 3.8-1.6 1.2C9.81 13.75 7 10 7 10l-6 8h22L14 6z" />
      </MIcon>
    ),
    activities: [
      { id: 'mountain_hike', label: 'Mountain hike' },
      { id: 'desert_camp', label: 'Desert camping' },
      { id: 'bird_watching', label: 'Bird watching' },
      { id: 'cycling_tour', label: 'Cycling tour' },
    ],
  },
  {
    id: 'art',
    label: 'Art & culture',
    hint: 'Museums, galleries, and performances',
    icon: (
      <MIcon>
        <path d="M12 2l-5.5 9h11L12 2zm0 3.84L13.93 9h-3.87L12 5.84zM17.5 13c-2.49 0-4.5 2.01-4.5 4.5s2.01 4.5 4.5 4.5 4.5-2.01 4.5-4.5-2.01-4.5-4.5-4.5zm0 7c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5zM3 21.5h8v-8H3v8z" />
      </MIcon>
    ),
    activities: [
      { id: 'gallery_tour', label: 'Gallery tour' },
      { id: 'live_music', label: 'Live traditional music' },
      { id: 'theater', label: 'Theater performance' },
      { id: 'photo_walk', label: 'Photography walk' },
    ],
  },
  {
    id: 'wellness',
    label: 'Wellness',
    hint: 'Yoga, meditation, and relaxation',
    icon: (
      <MIcon>
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" />
      </MIcon>
    ),
    activities: [
      { id: 'yoga', label: 'Yoga session' },
      { id: 'meditation', label: 'Guided meditation' },
      { id: 'breathwork', label: 'Breathwork class' },
      { id: 'spa_ritual', label: 'Traditional spa ritual' },
    ],
  },
];

export const SERVICE_CATALOG: CatalogCategory[] = [
  {
    id: 'beauty',
    label: 'Makeup & beauty',
    hint: 'Hair, makeup, nails at guest location',
    icon: (
      <MIcon>
        <path d="M12 22c4.97 0 9-4.03 9-9-4.97 0-9 4.03-9 9zM5.6 10.25c0 1.38 1.12 2.5 2.5 2.5.53 0 1.01-.16 1.42-.44l-.02.19c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5l-.02-.19c.4.28.89.44 1.42.44 1.38 0 2.5-1.12 2.5-2.5 0-1-.59-1.85-1.43-2.25.84-.4 1.43-1.25 1.43-2.25 0-1.38-1.12-2.5-2.5-2.5-.53 0-1.01.16-1.42.44l.02-.19C14.5 2.12 13.38 1 12 1S9.5 2.12 9.5 3.5l.02.19c-.4-.28-.89-.44-1.42-.44-1.38 0-2.5 1.12-2.5 2.5 0 1 .59 1.85 1.43 2.25-.84.4-1.43 1.25-1.43 2.25z" />
      </MIcon>
    ),
    activities: [
      { id: 'bridal_makeup', label: 'Bridal makeup' },
      { id: 'everyday_makeup', label: 'Everyday makeup' },
      { id: 'hair_styling', label: 'Hair styling' },
      { id: 'manicure', label: 'Manicure & nails' },
    ],
  },
  {
    id: 'photography',
    label: 'Photography',
    hint: 'Portrait, event, and product shoots',
    icon: (
      <MIcon>
        <path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" />
        <path d="M9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z" />
      </MIcon>
    ),
    activities: [
      { id: 'portrait', label: 'Portrait session' },
      { id: 'wedding', label: 'Wedding photography' },
      { id: 'product', label: 'Product photos' },
      { id: 'family', label: 'Family photoshoot' },
    ],
  },
  {
    id: 'cleaning',
    label: 'Home cleaning',
    hint: 'Deep clean and regular housekeeping',
    icon: (
      <MIcon>
        <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5z" />
      </MIcon>
    ),
    activities: [
      { id: '1br_clean', label: '1 bedroom clean' },
      { id: '2br_clean', label: '2 bedroom clean' },
      { id: 'deep_clean', label: 'Deep clean' },
      { id: 'move_out', label: 'Move-out cleaning' },
    ],
  },
  {
    id: 'repair',
    label: 'Repairs & maintenance',
    hint: 'Plumbing, electrical, and fixes',
    icon: (
      <MIcon>
        <path d="m22.7 19-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z" />
      </MIcon>
    ),
    activities: [
      { id: 'plumbing', label: 'Plumbing visit' },
      { id: 'electrical', label: 'Electrical repair' },
      { id: 'appliance', label: 'Appliance fix' },
      { id: 'ac_service', label: 'AC service' },
    ],
  },
  {
    id: 'tutoring',
    label: 'Private lessons',
    hint: 'Language, music, and academic help',
    icon: (
      <MIcon>
        <path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3 1 9l11 6 9-4.91V17h2V9L12 3z" />
      </MIcon>
    ),
    activities: [
      { id: 'english', label: 'English tutoring' },
      { id: 'music', label: 'Music lesson' },
      { id: 'math', label: 'Math tutoring' },
      { id: 'coding', label: 'Coding lesson' },
    ],
  },
  {
    id: 'catering',
    label: 'Catering & events',
    hint: 'Party food and on-site catering',
    icon: (
      <MIcon>
        <path d="M8.1 13.34l2.83-2.83L3.91 3.5c-1.56 1.56-1.56 4.09 0 5.66l4.19 4.18zm6.78-1.81c1.53.71 3.68.21 5.27-1.38 1.91-1.91 2.28-4.65.81-6.12-1.46-1.46-4.2-1.1-6.12.81-1.59 1.59-2.09 3.74-1.38 5.27L3.7 19.87l1.41 1.41L12 14.41l6.88 6.88 1.41-1.41L13.41 13l1.47-1.47z" />
      </MIcon>
    ),
    activities: [
      { id: 'home_party', label: 'Home party catering' },
      { id: 'corporate', label: 'Corporate lunch' },
      { id: 'bbq', label: 'BBQ setup' },
      { id: 'dessert_table', label: 'Dessert table' },
    ],
  },
];

export function findCategory(catalog: CatalogCategory[], id: string) {
  return catalog.find((c) => c.id === id);
}

export function activityLabel(
  catalog: CatalogCategory[],
  categoryId: string,
  presetId: string,
  custom: string,
): string {
  if (custom.trim()) return custom.trim();
  const cat = findCategory(catalog, categoryId);
  return cat?.activities.find((a) => a.id === presetId)?.label ?? presetId;
}
