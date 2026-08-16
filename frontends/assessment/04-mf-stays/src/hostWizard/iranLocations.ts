/**
 * Lightweight Iran province → city cascading lists for the host wizard.
 *
 * Known simplification: there is no full neighborhood (محله) hierarchy in this
 * MF — محله stays a free-text field. City lists cover major cities only and
 * can be expanded later without changing the form shape.
 */

export type IranProvince = {
  id: string;
  name: string;
  cities: string[];
};

export const IRAN_PROVINCES: IranProvince[] = [
  { id: 'azarbaijan-sharqi', name: 'آذربایجان شرقی', cities: ['تبریز', 'مراغه', 'مرند', 'اهر', 'میانه'] },
  { id: 'azarbaijan-gharbi', name: 'آذربایجان غربی', cities: ['ارومیه', 'خوی', 'مهاباد', 'بوکان', 'میاندوآب'] },
  { id: 'ardabil', name: 'اردبیل', cities: ['اردبیل', 'پارس‌آباد', 'مشگین‌شهر', 'خلخال'] },
  { id: 'isfahan', name: 'اصفهان', cities: ['اصفهان', 'کاشان', 'نجف‌آباد', 'خمینی‌شهر', 'شاهین‌شهر'] },
  { id: 'alborz', name: 'البرز', cities: ['کرج', 'فردیس', 'نظرآباد', 'ساوجبلاغ', 'طالقان'] },
  { id: 'ilam', name: 'ایلام', cities: ['ایلام', 'دهلران', 'آبدانان', 'ایوان'] },
  { id: 'bushehr', name: 'بوشهر', cities: ['بوشهر', 'برازجان', 'گناوه', 'کنگان', 'عسلویه'] },
  { id: 'tehran', name: 'تهران', cities: ['تهران', 'اسلامشهر', 'شهریار', 'ری', 'پردیس', 'دماوند', 'فیروزکوه'] },
  { id: 'chaharmahal', name: 'چهارمحال و بختیاری', cities: ['شهرکرد', 'بروجن', 'فارسان', 'لردگان'] },
  { id: 'khorasan-jonubi', name: 'خراسان جنوبی', cities: ['بیرجند', 'قائن', 'فردوس', 'طبس'] },
  { id: 'khorasan-razavi', name: 'خراسان رضوی', cities: ['مشهد', 'نیشابور', 'سبزوار', 'تربت‌حیدریه', 'قوچان'] },
  { id: 'khorasan-shomali', name: 'خراسان شمالی', cities: ['بجنورد', 'شیروان', 'اسفراین'] },
  { id: 'khuzestan', name: 'خوزستان', cities: ['اهواز', 'آبادان', 'دزفول', 'خرمشهر', 'ماهشهر'] },
  { id: 'zanjan', name: 'زنجان', cities: ['زنجان', 'ابهر', 'خدابنده', 'خرمدره'] },
  { id: 'semnan', name: 'سمنان', cities: ['سمنان', 'شاهرود', 'دامغان', 'گرمسار'] },
  { id: 'sistan', name: 'سیستان و بلوچستان', cities: ['زاهدان', 'چابهار', 'ایرانشهر', 'زابل'] },
  { id: 'fars', name: 'فارس', cities: ['شیراز', 'مرودشت', 'جهرم', 'فسا', 'لار'] },
  { id: 'qazvin', name: 'قزوین', cities: ['قزوین', 'تاکستان', 'آبیک', 'بوئین‌زهرا'] },
  { id: 'qom', name: 'قم', cities: ['قم'] },
  { id: 'kurdistan', name: 'کردستان', cities: ['سنندج', 'سقز', 'مریوان', 'بانه'] },
  { id: 'kerman', name: 'کرمان', cities: ['کرمان', 'رفسنجان', 'جیرفت', 'سیرجان', 'بم'] },
  { id: 'kermanshah', name: 'کرمانشاه', cities: ['کرمانشاه', 'اسلام‌آباد غرب', 'پاوه', 'سنقر'] },
  { id: 'kohgiluyeh', name: 'کهگیلویه و بویراحمد', cities: ['یاسوج', 'دوگنبدان', 'دهدشت'] },
  { id: 'golestan', name: 'گلستان', cities: ['گرگان', 'گنبد کاووس', 'علی‌آباد کتول', 'بندر ترکمن'] },
  { id: 'gilan', name: 'گیلان', cities: ['رشت', 'انزلی', 'لاهیجان', 'آستارا', 'تالش'] },
  { id: 'lorestan', name: 'لرستان', cities: ['خرم‌آباد', 'بروجرد', 'دورود', 'الیگودرز'] },
  { id: 'mazandaran', name: 'مازندران', cities: ['ساری', 'بابل', 'آمل', 'قائم‌شهر', 'چالوس', 'رامسر'] },
  { id: 'markazi', name: 'مرکزی', cities: ['اراک', 'ساوه', 'خمین', 'محلات'] },
  { id: 'hormozgan', name: 'هرمزگان', cities: ['بندرعباس', 'کیش', 'قشم', 'میناب'] },
  { id: 'hamadan', name: 'همدان', cities: ['همدان', 'ملایر', 'نهاوند', 'تویسرکان'] },
  { id: 'yazd', name: 'یزد', cities: ['یزد', 'میبد', 'اردکان', 'بافق'] },
];

export function findProvinceByName(name: string): IranProvince | undefined {
  const n = name.trim();
  return IRAN_PROVINCES.find((p) => p.name === n || p.id === n);
}

export function citiesForProvince(provinceName: string): string[] {
  return findProvinceByName(provinceName)?.cities ?? [];
}

/** Best-effort province for a known city (map reverse-geocode / demo fill). */
export function provinceForCity(cityName: string): string {
  const city = cityName.trim();
  if (!city) return '';
  for (const p of IRAN_PROVINCES) {
    if (p.cities.includes(city)) return p.name;
  }
  return '';
}
