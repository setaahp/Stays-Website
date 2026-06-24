export const PHOTO_ROOM_LABELS = [
  'Living room',
  'Full kitchen',
  'Bedroom',
  'Bathroom',
  'Dining area',
  'Exterior',
  'Pool & outdoor',
  'Additional photos',
] as const;

export type PhotoTourSection = {
  label: string;
  photos: Array<{ url: string; wide: boolean }>;
};

/** Airbnb-style grouped sections for scrollable photo tour */
export function buildPhotoTourSections(photos: string[]): PhotoTourSection[] {
  if (!photos.length) return [];

  const sections: PhotoTourSection[] = [];
  let idx = 0;
  let labelI = 0;

  while (idx < photos.length) {
    const label = PHOTO_ROOM_LABELS[labelI % PHOTO_ROOM_LABELS.length]!;
    labelI++;
    const remaining = photos.length - idx;

    if (remaining >= 3 && sections.length === 0) {
      sections.push({
        label,
        photos: [{ url: photos[idx]!, wide: true }],
      });
      idx += 1;
      continue;
    }

    if (remaining >= 2) {
      sections.push({
        label,
        photos: [
          { url: photos[idx]!, wide: false },
          { url: photos[idx + 1]!, wide: false },
        ],
      });
      idx += 2;
      continue;
    }

    sections.push({
      label,
      photos: [{ url: photos[idx]!, wide: true }],
    });
    idx += 1;
  }

  return sections;
}
