import type { ComponentType } from 'react';
import type { Listing } from '../api/client';
import {
  IconBeach,
  IconBeauty,
  IconCabin,
  IconCamera,
  IconCatering,
  IconCity,
  IconClean,
  IconCooking,
  IconCraft,
  IconDesert,
  IconDesign,
  IconFarm,
  IconForest,
  IconGrid,
  IconIsland,
  IconLuxury,
  IconMountain,
  IconPool,
  IconRepair,
  IconTalk,
  IconTraditional,
  IconTutor,
  IconView,
  IconVilla,
  IconWellness,
  type IconProps,
} from '../components/icons/SabatIcons';
import type { LocaleKey } from '../i18n/fa';

export type CategoryId = keyof LocaleKey['categories'];
export type StayCategory = {
  id: CategoryId;
  Icon: ComponentType<IconProps>;
  match?: (haystack: string) => boolean;
};
export type OfferingKind = 'home' | 'experience' | 'service';

function has(...tokens: string[]) {
  return (haystack: string) => tokens.some((t) => haystack.includes(t));
}

export const STAY_CATEGORIES: StayCategory[] = [
  { id: 'all', Icon: IconGrid },
  { id: 'villa', Icon: IconVilla, match: has('ویلا', 'villa') },
  { id: 'cabin', Icon: IconCabin, match: has('کلبه', 'cabin', 'چوب') },
  { id: 'sea', Icon: IconBeach, match: has('ساحل', 'دریا', 'جزیره', 'کیش', 'قشم', 'بندر', 'beach') },
  { id: 'mountain', Icon: IconMountain, match: has('کوه', 'آلپ', 'دماوند', 'سپیدان', 'mountain') },
  { id: 'desert', Icon: IconDesert, match: has('کویر', 'صحرا', 'مرنجاب', 'مصر', 'desert') },
  { id: 'forest', Icon: IconForest, match: has('جنگل', 'شمال', 'گیلان', 'ماسوله', 'رامسر', 'forest') },
  { id: 'traditional', Icon: IconTraditional, match: has('سنتی', 'بومی', 'حیاط', 'قدیمی', 'تاریخی', 'یزد', 'کاشان', 'traditional') },
  { id: 'pool', Icon: IconPool, match: has('استخر', 'pool') },
  { id: 'view', Icon: IconView, match: has('منظره', 'ویو', 'چشم‌انداز', 'view') },
  { id: 'city', Icon: IconCity, match: has('تهران', 'اصفهان', 'آپارتمان', 'مرکز شهر', 'شهری', 'city') },
  { id: 'farm', Icon: IconFarm, match: has('مزرعه', 'روستا', 'باغ', 'farm') },
  { id: 'luxury', Icon: IconLuxury, match: has('لوکس', 'luxury', 'مجلل') },
  { id: 'island', Icon: IconIsland, match: has('جزیره', 'کیش', 'قشم', 'هرمز', 'island') },
  { id: 'design', Icon: IconDesign, match: has('طراحی', 'مدرن', 'معماری', 'design') },
];

export const EXPERIENCE_CATEGORIES: StayCategory[] = [
  { id: 'all', Icon: IconGrid },
  { id: 'cooking', Icon: IconCooking, match: has('آشپزی', 'غذا', 'نان', 'شام', 'cooking', 'food') },
  { id: 'pottery', Icon: IconCraft, match: has('سفال', 'صنایع', 'خوشنویسی', 'مینیاتور', 'craft', 'pottery') },
  { id: 'lecture', Icon: IconTalk, match: has('کارگاه', 'گفت‌وگو', 'قصه', 'منتور', 'زبان', 'lecture', 'workshop') },
  { id: 'outdoor', Icon: IconMountain, match: has('طبیعت', 'کوه', 'کمپ', 'دوچرخه', 'پیاده‌روی', 'outdoor', 'hike') },
  { id: 'art', Icon: IconDesign, match: has('هنر', 'گالری', 'موسیقی', 'تئاتر', 'عکاسی', 'art', 'music') },
  { id: 'wellness', Icon: IconWellness, match: has('یوگا', 'مدیتیشن', 'آرامش', 'اسپا', 'تندرستی', 'yoga', 'wellness') },
  { id: 'city-exp', Icon: IconCity, match: has('شهر', 'تهران', 'اصفهان', 'بازار', 'محله', 'city') },
  { id: 'sea-exp', Icon: IconBeach, match: has('ساحل', 'دریا', 'کیش', 'قشم', 'غواصی', 'beach') },
];

export const SERVICE_CATEGORIES: StayCategory[] = [
  { id: 'all', Icon: IconGrid },
  { id: 'beauty', Icon: IconBeauty, match: has('آرایش', 'زیبایی', 'مو', 'ناخن', 'عروس', 'beauty', 'makeup') },
  { id: 'photography', Icon: IconCamera, match: has('عکس', 'عکاسی', 'پرتره', 'photo', 'camera') },
  { id: 'cleaning', Icon: IconClean, match: has('نظافت', 'تمیز', 'خانه‌داری', 'clean') },
  { id: 'repair', Icon: IconRepair, match: has('تعمیر', 'لوله‌کشی', 'برق', 'کولر', 'repair', 'plumbing') },
  { id: 'tutoring', Icon: IconTutor, match: has('تدریس', 'کلاس', 'آموزش', 'موسیقی', 'زبان', 'tutor', 'lesson') },
  { id: 'catering', Icon: IconCatering, match: has('پذیرایی', 'کترینگ', 'مهمانی', 'باربیکیو', 'catering', 'party') },
  { id: 'home-svc', Icon: IconVilla, match: has('منزل', 'خانه', 'در محل', 'home') },
];

export function categoriesForOffering(offering: OfferingKind | string | null | undefined): StayCategory[] {
  if (offering === 'experience') return EXPERIENCE_CATEGORIES;
  if (offering === 'service') return SERVICE_CATEGORIES;
  return STAY_CATEGORIES;
}

export function listingMatchesCategory(
  listing: Pick<Listing, 'title' | 'city' | 'address' | 'description' | 'amenities' | 'property_type'>,
  categoryId: string,
  offering?: OfferingKind | string | null,
): boolean {
  if (!categoryId || categoryId === 'all') return true;
  const cat = categoriesForOffering(offering).find((c) => c.id === categoryId);
  if (!cat?.match) return true;
  const amenityText = Array.isArray(listing.amenities) ? listing.amenities.join(' ') : '';
  const haystack =
    `${listing.title} ${listing.city} ${listing.address ?? ''} ${listing.description ?? ''} ${listing.property_type ?? ''} ${amenityText}`.toLowerCase();
  return cat.match(haystack);
}

/** Search filters to pass alongside pinned discovery for a category row. */
export function categorySearchExtra(categoryId: string): Record<string, string> {
  switch (categoryId) {
    case 'villa':
      return { property_type: 'villa' };
    case 'cabin':
      return { property_type: 'cabin' };
    case 'pool':
      return { amenities: 'pool' };
    case 'city':
    case 'city-exp':
      return {};
    default:
      return {};
  }
}

export function findCategoryListing(
  listings: Listing[],
  categoryId: string,
  offering: OfferingKind = 'home',
): Listing | undefined {
  return listings.find((l) => listingMatchesCategory(l, categoryId, offering));
}
