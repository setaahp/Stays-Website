const ESSENTIALS = new Set([
  'wifi',
  'kitchen',
  'washer',
  'ac',
  'heating',
  'workspace',
  'tv',
  'breakfast',
]);

const FEATURES = new Set(['pool', 'parking', 'elevator', 'beach_access', 'yard', 'bbq']);

const SAFETY = new Set([
  'smoke_alarm',
  'carbon_monoxide_alarm',
  'fire_extinguisher',
  'first_aid_kit',
  'security_cameras',
]);

export type AmenityGroup = {
  title: string;
  items: string[];
};

export function groupAmenities(amenities: string[]): AmenityGroup[] {
  const essentials: string[] = [];
  const features: string[] = [];
  const safety: string[] = [];
  const more: string[] = [];

  for (const a of amenities) {
    const key = a.toLowerCase();
    if (ESSENTIALS.has(key)) essentials.push(a);
    else if (FEATURES.has(key)) features.push(a);
    else if (SAFETY.has(key)) safety.push(a);
    else more.push(a);
  }

  const groups: AmenityGroup[] = [];
  if (essentials.length) groups.push({ title: 'ضروری‌ها', items: essentials });
  if (features.length) groups.push({ title: 'امکانات', items: features });
  if (safety.length) groups.push({ title: 'ایمنی', items: safety });
  if (more.length) groups.push({ title: 'سایر', items: more });
  return groups;
}
