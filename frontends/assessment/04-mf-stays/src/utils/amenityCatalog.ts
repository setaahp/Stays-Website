import type { AmenityGroup } from './amenityGroups';

const CATALOG: Array<{ titleKey: string; keys: string[] }> = [
  {
    titleKey: 'bathroom',
    keys: ['hair_dryer', 'shampoo', 'hot_water', 'bath', 'bidet'],
  },
  {
    titleKey: 'bedroom',
    keys: ['bed_linens', 'extra_pillows', 'wardrobe', 'hangers', 'iron'],
  },
  {
    titleKey: 'entertainment',
    keys: ['tv', 'sound_system', 'books', 'board_games', 'pool_table'],
  },
  {
    titleKey: 'climate',
    keys: ['ac', 'heating', 'fan', 'fireplace'],
  },
  {
    titleKey: 'internet',
    keys: ['wifi', 'workspace', 'ethernet'],
  },
  {
    titleKey: 'kitchen',
    keys: ['kitchen', 'breakfast', 'coffee_maker', 'microwave', 'dishwasher', 'refrigerator'],
  },
  {
    titleKey: 'outdoor',
    keys: ['pool', 'parking', 'yard', 'bbq', 'beach_access', 'elevator', 'washer'],
  },
  {
    titleKey: 'safety',
    keys: [
      'smoke_alarm',
      'carbon_monoxide_alarm',
      'fire_extinguisher',
      'first_aid_kit',
      'security_cameras',
    ],
  },
];

const KEY_SET = new Map<string, string>();
for (const cat of CATALOG) {
  for (const k of cat.keys) KEY_SET.set(k, cat.titleKey);
}

export function groupAmenitiesForDetail(amenities: string[]): Array<AmenityGroup & { titleKey: string }> {
  const buckets = new Map<string, string[]>();
  const other: string[] = [];

  for (const a of amenities) {
    const key = a.toLowerCase();
    const cat = KEY_SET.get(key);
    if (cat) {
      const list = buckets.get(cat) ?? [];
      list.push(a);
      buckets.set(cat, list);
    } else {
      other.push(a);
    }
  }

  const groups: Array<AmenityGroup & { titleKey: string }> = [];
  for (const cat of CATALOG) {
    const items = buckets.get(cat.titleKey);
    if (items?.length) {
      groups.push({ title: cat.titleKey, titleKey: cat.titleKey, items });
    }
  }
  if (other.length) {
    groups.push({ title: 'other', titleKey: 'other', items: other });
  }
  return groups;
}

export function allAmenityCatalogKeys(): string[] {
  return CATALOG.flatMap((c) => c.keys);
}

export function amenityCatalogGroups(): Array<{ titleKey: string; keys: string[] }> {
  return CATALOG.map((c) => ({ titleKey: c.titleKey, keys: [...c.keys] }));
}
