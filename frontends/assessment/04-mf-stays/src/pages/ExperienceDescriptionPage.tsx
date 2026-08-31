import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Camera,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  User,
  UserCircle,
} from 'lucide-react';

type Screen = 'intro' | 'picker';

type TitleVariant = {
  id: string;
  titleTemplate: string;
  description: string;
};

const MAX_CUSTOM_LENGTH = 50;

const TITLE_TEMPLATES: Record<string, TitleVariant[]> = {
  'cultural-tour': [
    { id: 'a', titleTemplate: 'کشف فرهنگ محلی با {name}', description: 'من سنت‌ها و داستان‌های پنهان شهر را با شما به اشتراک می‌گذارم.' },
    { id: 'b', titleTemplate: 'سفر فرهنگی اصیل با {name}', description: 'تجربه‌ای عمیق از فرهنگ و زندگی روزمره محلی.' },
    { id: 'c', titleTemplate: 'تور فرهنگی منحصربه‌فرد با {name}', description: 'مسیرهایی که کمتر کسی می‌بیند، همراه با روایت زنده.' },
  ],
  'landmark-tour': [
    { id: 'a', titleTemplate: 'بازدید از بناهای تاریخی با {name}', description: 'من داستان پشت هر بنای ماندگار را برایتان تعریف می‌کنم.' },
    { id: 'b', titleTemplate: 'گشت میان آثار میراث با {name}', description: 'سفری جذاب میان نمادهای تاریخی شهر.' },
    { id: 'c', titleTemplate: 'کشف بناهای نمادین با {name}', description: 'نگاهی تازه به معماری و تاریخ محلی.' },
  ],
  'museum-tour': [
    { id: 'a', titleTemplate: 'تور اختصاصی موزه با {name}', description: 'من آثار مهم را با روایت شخصی معرفی می‌کنم.' },
    { id: 'b', titleTemplate: 'گشت هنری در موزه با {name}', description: 'تجربه‌ای آرام و آموزنده در میان آثار هنری.' },
    { id: 'c', titleTemplate: 'کشف گنجینه‌های موزه با {name}', description: 'مسیر انتخابی برای دیدن بهترین بخش‌های موزه.' },
  ],
  'walking-tour': [
    { id: 'a', titleTemplate: 'پیاده‌روی شهری با {name}', description: 'من محله‌های جذاب را قدم‌به‌قدم کشف می‌کنم.' },
    { id: 'b', titleTemplate: 'گشت پیاده در دل شهر با {name}', description: 'مسیرهایی پنهان و دیدنی برای گردشگران.' },
    { id: 'c', titleTemplate: 'تور پیاده‌روی زنده با {name}', description: 'تجربه‌ای صمیمی و نزدیک به زندگی محلی.' },
  ],
  dining: [
    { id: 'a', titleTemplate: 'تجربه غذاخوری اصیل با {name}', description: 'من بهترین طعم‌های محلی را در کنار شما می‌چشیم.' },
    { id: 'b', titleTemplate: 'شام خاطره‌انگیز با {name}', description: 'فضایی گرم با غذاهای محبوب منطقه.' },
    { id: 'c', titleTemplate: 'مزه‌های محلی با {name}', description: 'سفری خوشمزه در دل فرهنگ غذایی شهر.' },
  ],
  'cooking-class': [
    { id: 'a', titleTemplate: 'کلاس آشپزی خانگی با {name}', description: 'من دستور پخت غذاهای محلی را قدم‌به‌قدم آموزش می‌دهم.' },
    { id: 'b', titleTemplate: 'آشپزی اصیل با {name}', description: 'یادگیری تکنیک‌ها و طعم‌های سنتی.' },
    { id: 'c', titleTemplate: 'کارگاه آشپزی صمیمی با {name}', description: 'تجربه‌ای عملی و لذت‌بخش در آشپزخانه.' },
  ],
  'food-tour': [
    { id: 'a', titleTemplate: 'تور غذایی خاص با {name}', description: 'من بهترین ایستگاه‌های غذا را معرفی می‌کنم.' },
    { id: 'b', titleTemplate: 'گشت طعم‌های محلی با {name}', description: 'مسیر خوشمزه‌ای در میان غذاهای خیابانی و سنتی.' },
    { id: 'c', titleTemplate: 'کشف طعم‌های شهر با {name}', description: 'تجربه‌ای متنوع از غذاهای محبوب منطقه.' },
  ],
  tasting: [
    { id: 'a', titleTemplate: 'چشیدن طعم‌های ویژه با {name}', description: 'من نمونه‌های منتخب را برایتان آماده می‌کنم.' },
    { id: 'b', titleTemplate: 'تجربه چشیدن اصیل با {name}', description: 'آشنایی با طعم‌ها و داستان پشت آن‌ها.' },
    { id: 'c', titleTemplate: 'مسیر چشیدن محلی با {name}', description: 'لحظاتی خوشایند با طعم‌های منحصربه‌فرد.' },
  ],
  'architecture-tour': [
    { id: 'a', titleTemplate: 'تور معماری چشمگیر با {name}', description: 'من سبک‌ها و جزئیات بناها را توضیح می‌دهم.' },
    { id: 'b', titleTemplate: 'کشف معماری شهر با {name}', description: 'نگاهی هنری به ساختمان‌ها و فضاهای شهری.' },
    { id: 'c', titleTemplate: 'گشت معماری منحصربه‌فرد با {name}', description: 'مسیر انتخابی میان شاهکارهای معماری.' },
  ],
  'art-workshop': [
    { id: 'a', titleTemplate: 'کارگاه هنری خلاق با {name}', description: 'من در خلق اثر هنری کنار شما هستم.' },
    { id: 'b', titleTemplate: 'تجربه هنری عملی با {name}', description: 'یادگیری تکنیک‌ها در فضایی الهام‌بخش.' },
    { id: 'c', titleTemplate: 'هنر و خلاقیت با {name}', description: 'جلسه‌ای صمیمی برای کشف استعداد هنری.' },
  ],
  'gallery-tour': [
    { id: 'a', titleTemplate: 'تور گالری هنری با {name}', description: 'من آثار برجسته را با روایت شخصی معرفی می‌کنم.' },
    { id: 'b', titleTemplate: 'گشت میان آثار معاصر با {name}', description: 'تجربه‌ای الهام‌بخش در دنیای هنر.' },
    { id: 'c', titleTemplate: 'کشف گالری‌های برتر با {name}', description: 'مسیر انتخابی برای دوستداران هنر.' },
  ],
  'shopping-fashion': [
    { id: 'a', titleTemplate: 'تجربه خرید و مد با {name}', description: 'من بهترین بوتیک‌ها و بازارهای محلی را می‌شناسم.' },
    { id: 'b', titleTemplate: 'گشت مد و سبک با {name}', description: 'کشف ترندها و کالاهای دست‌ساز منطقه.' },
    { id: 'c', titleTemplate: 'خرید منحصربه‌فرد با {name}', description: 'تجربه‌ای شخصی‌سازی‌شده برای علاقه‌مندان به مد.' },
  ],
  outdoor: [
    { id: 'a', titleTemplate: 'پیمایش مسیرهای طبیعت با {name}', description: 'من مسیرهای کمترشناخته‌شده طبیعت را به شما نشان می‌دهم.' },
    { id: 'b', titleTemplate: 'ماجراجویی در فضای باز با {name}', description: 'یک تجربه هیجان‌انگیز در دل طبیعت.' },
    { id: 'c', titleTemplate: 'کاوش در طبیعت بکر با {name}', description: 'لحظاتی آرام و به‌یادماندنی در طبیعت.' },
  ],
  flying: [
    { id: 'a', titleTemplate: 'تجربه پرواز هیجان‌انگیز با {name}', description: 'من همراه شما در یک ماجراجویی هوایی هستم.' },
    { id: 'b', titleTemplate: 'پرواز بر فراز مناظر با {name}', description: 'منظره‌ای فراموش‌نشدنی از آسمان.' },
    { id: 'c', titleTemplate: 'ماجراجویی هوایی با {name}', description: 'تجربه‌ای متفاوت و به‌یادماندنی.' },
  ],
  'water-sport': [
    { id: 'a', titleTemplate: 'ورزش آبی هیجان‌انگیز با {name}', description: 'من در آب، تجربه‌ای امن و سرگرم‌کننده می‌سازم.' },
    { id: 'b', titleTemplate: 'ماجراجویی دریایی با {name}', description: 'فعالیت‌های آبی مناسب سطح مهارت شما.' },
    { id: 'c', titleTemplate: 'تجربه آب و طبیعت با {name}', description: 'ترکیبی از هیجان و آرامش در کنار آب.' },
  ],
  wildlife: [
    { id: 'a', titleTemplate: 'کشف حیات‌وحش با {name}', description: 'من موجودات و زیست‌بوم محلی را معرفی می‌کنم.' },
    { id: 'b', titleTemplate: 'تجربه طبیعت وحشی با {name}', description: 'مشاهده و یادگیری در محیط طبیعی.' },
    { id: 'c', titleTemplate: 'سفر اکولوژیک با {name}', description: 'تجربه‌ای مسئولانه و آموزنده در طبیعت.' },
  ],
  'craft-workshop': [
    { id: 'a', titleTemplate: 'کارگاه صنایع‌دستی با {name}', description: 'من ساخت یک اثر دست‌ساز را آموزش می‌دهم.' },
    { id: 'b', titleTemplate: 'هنر دستی اصیل با {name}', description: 'آشنایی با تکنیک‌های سنتی و مواد محلی.' },
    { id: 'c', titleTemplate: 'خلق صنایع‌دستی با {name}', description: 'تجربه‌ای عملی با یادگاری منحصربه‌فرد.' },
  ],
  'writing-workshop': [
    { id: 'a', titleTemplate: 'کارگاه نویسندگی با {name}', description: 'من در پرورش ایده و متن کنار شما هستم.' },
    { id: 'b', titleTemplate: 'تمرین خلاق نویسندگی با {name}', description: 'جلسه‌ای الهام‌بخش برای نوشتن بهتر.' },
    { id: 'c', titleTemplate: 'کشف صدای نوشتاری با {name}', description: 'تمرین‌های عملی برای بیان داستان شخصی.' },
  ],
  'tech-workshop': [
    { id: 'a', titleTemplate: 'کارگاه فناوری با {name}', description: 'من مفاهیم عملی را به زبان ساده آموزش می‌دهم.' },
    { id: 'b', titleTemplate: 'یادگیری فناوری کاربردی با {name}', description: 'تمرکز بر پروژه‌های واقعی و کاربردی.' },
    { id: 'c', titleTemplate: 'تجربه نوآوری با {name}', description: 'جلسه‌ای تعاملی برای علاقه‌مندان به tech.' },
  ],
  'business-workshop': [
    { id: 'a', titleTemplate: 'کارگاه کسب‌وکار با {name}', description: 'من تجربه عملی و نکات کاربردی را به اشتراک می‌گذارم.' },
    { id: 'b', titleTemplate: 'مهارت‌های حرفه‌ای با {name}', description: 'تمرکز بر رشد فردی و حرفه‌ای.' },
    { id: 'c', titleTemplate: 'جلسه آموزشی کسب‌وکار با {name}', description: 'تجربه‌ای ساختاریافته برای کارآفرینان.' },
  ],
  'live-concert': [
    { id: 'a', titleTemplate: 'کنسرت زنده با {name}', description: 'من فضایی پرانرژی از موسیقی زنده می‌سازم.' },
    { id: 'b', titleTemplate: 'شب موسیقی زنده با {name}', description: 'اجرایی صمیمی و به‌یادماندنی.' },
    { id: 'c', titleTemplate: 'تجربه موسیقی زنده با {name}', description: 'ترکیبی از اجرا و ارتباط نزدیک با مخاطب.' },
  ],
  'music-workshop': [
    { id: 'a', titleTemplate: 'کارگاه موسیقی با {name}', description: 'من مبانی و تکنیک‌ها را عملی آموزش می‌دهم.' },
    { id: 'b', titleTemplate: 'یادگیری موسیقی با {name}', description: 'جلسه‌ای تعاملی برای همه سطوح.' },
    { id: 'c', titleTemplate: 'تجربه موسیقی خلاق با {name}', description: 'کشف صدا و ریتم در فضایی صمیمی.' },
  ],
  'music-club-tour': [
    { id: 'a', titleTemplate: 'تور کلاب موسیقی با {name}', description: 'من بهترین مکان‌های موسیقی شبانه را می‌شناسم.' },
    { id: 'b', titleTemplate: 'شب موسیقی و رقص با {name}', description: 'گشت شبانه میان فضاهای زنده موسیقی.' },
    { id: 'c', titleTemplate: 'کشف صحنه موسیقی با {name}', description: 'تجربه‌ای پرانرژی از شب زنده شهر.' },
  ],
  'instrument-lesson': [
    { id: 'a', titleTemplate: 'درس ساز با {name}', description: 'من آموزش شخصی‌سازی‌شده ارائه می‌دهم.' },
    { id: 'b', titleTemplate: 'یادگیری نواختن با {name}', description: 'تمرکز بر تکنیک و لذت نواختن.' },
    { id: 'c', titleTemplate: 'تجربه موسیقی یک‌به‌یک با {name}', description: 'جلسه‌ای متمرکز برای پیشرفت سریع.' },
  ],
  wellness: [
    { id: 'a', titleTemplate: 'تجربه سلامتی با {name}', description: 'من فضایی آرام برای تجدید انرژی می‌سازم.' },
    { id: 'b', titleTemplate: 'آرامش و تعادل با {name}', description: 'تمرین‌هایی برای رفع استرس و سبکی.' },
    { id: 'c', titleTemplate: 'مراقبت سلامتی با {name}', description: 'تجربه‌ای جامع و آرامش‌بخش.' },
  ],
  beauty: [
    { id: 'a', titleTemplate: 'تجربه زیبایی با {name}', description: 'من مراقبت‌های حرفه‌ای و ظریف ارائه می‌دهم.' },
    { id: 'b', titleTemplate: 'جلسه زیبایی اختصاصی با {name}', description: 'تمرکز بر جزئیات و نتیجه طبیعی.' },
    { id: 'c', titleTemplate: 'مراقبت و زیبایی با {name}', description: 'تجربه‌ای شخصی‌سازی‌شده برای مهمان.' },
  ],
  workout: [
    { id: 'a', titleTemplate: 'تمرین ورزشی با {name}', description: 'من برنامه‌ای متناسب با سطح شما طراحی می‌کنم.' },
    { id: 'b', titleTemplate: 'جلسه تناسب‌اندام با {name}', description: 'تمرینی پرانرژی و هدفمند.' },
    { id: 'c', titleTemplate: 'ورزش و تحرک با {name}', description: 'تجربه‌ای سالم و انگیزه‌بخش.' },
  ],
  'team-sport': [
    { id: 'a', titleTemplate: 'ورزش تیمی با {name}', description: 'من بازی‌ای سرگرم‌کننده و رقابتی برگزار می‌کنم.' },
    { id: 'b', titleTemplate: 'تجربه ورزش گروهی با {name}', description: 'فعالیت تیمی برای همه سطوح.' },
    { id: 'c', titleTemplate: 'مسابقه و همکاری با {name}', description: 'ترکیبی از هیجان و کار تیمی.' },
  ],
  'urban-photo-tour': [
    { id: 'a', titleTemplate: 'تور عکاسی شهری با {name}', description: 'من بهترین زوایا و نور را برای عکس می‌شناسم.' },
    { id: 'b', titleTemplate: 'کشف شهر از دریچه دوربین با {name}', description: 'مسیر عکاسی در نقاط دیدنی.' },
    { id: 'c', titleTemplate: 'عکاسی خیابانی با {name}', description: 'تجربه‌ای خلاقانه در فضای شهری.' },
  ],
  'nature-photo-tour': [
    { id: 'a', titleTemplate: 'تور عکاسی طبیعت با {name}', description: 'من مناظر طبیعی را برای ثبت لحظه معرفی می‌کنم.' },
    { id: 'b', titleTemplate: 'عکاسی در دل طبیعت با {name}', description: 'ترکیب پیاده‌روی و عکاسی حرفه‌ای.' },
    { id: 'c', titleTemplate: 'مناظر بکر با {name}', description: 'تجربه‌ای آرام برای عکاسان علاقه‌مند.' },
  ],
  'photo-workshop': [
    { id: 'a', titleTemplate: 'کارگاه عکاسی با {name}', description: 'من تکنیک‌ها و ترکیب‌بندی را آموزش می‌دهم.' },
    { id: 'b', titleTemplate: 'یادگیری عکاسی عملی با {name}', description: 'تمرین در میدان با بازخورد فوری.' },
    { id: 'c', titleTemplate: 'تجربه عکاسی خلاق با {name}', description: 'جلسه‌ای برای ارتقای مهارت بصری.' },
  ],
  'portrait-session': [
    { id: 'a', titleTemplate: 'عکاسی پرتره با {name}', description: 'من پرتره‌ای طبیعی و چشمگیر می‌سازم.' },
    { id: 'b', titleTemplate: 'جلسه عکاسی شخصی با {name}', description: 'تمرکز بر بیان شخصیت در تصویر.' },
    { id: 'c', titleTemplate: 'پرتره حرفه‌ای با {name}', description: 'تجربه‌ای آرام با نتیجه باکیفیت.' },
  ],
  'historical-tour': [
    { id: 'a', titleTemplate: 'تور تاریخی با {name}', description: 'من رویدادها و شخصیت‌های مهم را روایت می‌کنم.' },
    { id: 'b', titleTemplate: 'سفر در تاریخ شهر با {name}', description: 'مسیر انتخابی میان نقاط تاریخی.' },
    { id: 'c', titleTemplate: 'کشف گذشته با {name}', description: 'تجربه‌ای عمیق از تاریخ محلی.' },
  ],
  'ancient-sites': [
    { id: 'a', titleTemplate: 'بازدید از بناهای باستانی با {name}', description: 'من داستان آثار کهن را زنده می‌کنم.' },
    { id: 'b', titleTemplate: 'گشت میان میراث باستانی با {name}', description: 'سفری در زمان میان آثار ماندگار.' },
    { id: 'c', titleTemplate: 'کشف آثار کهن با {name}', description: 'تجربه‌ای آموزنده در میان تاریخ.' },
  ],
  'old-neighborhoods': [
    { id: 'a', titleTemplate: 'تور محله‌های قدیمی با {name}', description: 'من بافت تاریخی و زندگی محلی را نشان می‌دهم.' },
    { id: 'b', titleTemplate: 'گشت در کوچه‌های قدیم با {name}', description: 'مسیر صمیمی میان خانه‌ها و بازارچه‌ها.' },
    { id: 'c', titleTemplate: 'کشف محله تاریخی با {name}', description: 'تجربه‌ای نزدیک به فرهنگ محلی.' },
  ],
  'bar-tour': [
    { id: 'a', titleTemplate: 'تور بارها با {name}', description: 'من بهترین مکان‌های شبانه را معرفی می‌کنم.' },
    { id: 'b', titleTemplate: 'شب گشت بار با {name}', description: 'تجربه‌ای اجتماعی و سرگرم‌کننده.' },
    { id: 'c', titleTemplate: 'کشف نوشیدنی‌های محلی با {name}', description: 'مسیر انتخابی میان بارهای محبوب.' },
  ],
  nightclub: [
    { id: 'a', titleTemplate: 'تجربه کلاب شبانه با {name}', description: 'من فضایی پرانرژی از شب را می‌سازم.' },
    { id: 'b', titleTemplate: 'شب رقص و موسیقی با {name}', description: 'تجربه‌ای هیجان‌انگیز در کلاب.' },
    { id: 'c', titleTemplate: 'سرگرمی شبانه با {name}', description: 'شبی فراموش‌نشدنی در قلب شهر.' },
  ],
  'live-event': [
    { id: 'a', titleTemplate: 'رویداد زنده با {name}', description: 'من اجرایی پرانرژی و تعاملی برگزار می‌کنم.' },
    { id: 'b', titleTemplate: 'شب اجرای زنده با {name}', description: 'تجربه‌ای نزدیک به صحنه و هنرمند.' },
    { id: 'c', titleTemplate: 'تجربه فرهنگی شبانه با {name}', description: 'برنامه‌ای متنوع برای یک شب خاص.' },
  ],
  'night-street-tour': [
    { id: 'a', titleTemplate: 'تور خیابانی شبانه با {name}', description: 'من زیبایی شهر در شب را نشان می‌دهم.' },
    { id: 'b', titleTemplate: 'گشت شبانه در شهر با {name}', description: 'مسیر امن و جذاب برای شب‌گردی.' },
    { id: 'c', titleTemplate: 'کشف شب شهر با {name}', description: 'تجربه‌ای متفاوت از فضای شبانه.' },
  ],
};

const DEFAULT_TEMPLATES: TitleVariant[] = [
  { id: 'a', titleTemplate: 'تجربه منحصربه‌فرد با {name}', description: 'من تجربه‌ای شخصی و به‌یادماندنی برای مهمانان می‌سازم.' },
  { id: 'b', titleTemplate: 'ماجراجویی اختصاصی با {name}', description: 'سفری متفاوت با راهنمایی حرفه‌ای.' },
  { id: 'c', titleTemplate: 'کشف تازه با {name}', description: 'لحظاتی خاص که فقط با یک میزبان محلی ممکن است.' },
];

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: false },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'itinerary', icon: BookOpen, active: false },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: false },
  { id: 'title', icon: Award, active: true },
] as const;

function getHostName(): string {
  try {
    const raw = sessionStorage.getItem('exp_host_name') || sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim();
  } catch {
    /* ignore */
  }
  return 'میزبان';
}

function getSubcategoryId(): string {
  try {
    const raw = sessionStorage.getItem('exp_subcategory');
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: string };
      if (parsed.id) return parsed.id;
    }
  } catch {
    /* ignore */
  }
  return 'outdoor';
}

function getAvatarLetter(name: string): string {
  return name.charAt(0) || 'م';
}

function fillTemplate(template: string, name: string): string {
  return template.replace(/\{name\}/g, name);
}

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function ExperienceDescriptionPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'description' });
  const navigate = useNavigate();
  const hostName = useMemo(() => getHostName(), []);
  const subcategoryId = useMemo(() => getSubcategoryId(), []);
  const variants = useMemo(
    () =>
      (TITLE_TEMPLATES[subcategoryId] ?? DEFAULT_TEMPLATES).map(variant => ({
        ...variant,
        title: fillTemplate(variant.titleTemplate, hostName),
      })),
    [subcategoryId, hostName],
  );

  const [avatarLetter] = useState(() => getAvatarLetter(hostName));
  const [screen, setScreen] = useState<Screen>('intro');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');

  const canProceedPicker = selectedIndex !== null || customTitle.trim().length > 0;
  const atCustomLimit = customTitle.length >= MAX_CUSTOM_LENGTH;

  function selectCard(index: number) {
    setSelectedIndex(index);
    setCustomOpen(false);
    setCustomTitle('');
  }

  function openCustomInput() {
    setCustomOpen(true);
    setSelectedIndex(null);
  }

  function handleBack() {
    if (screen === 'picker') {
      setScreen('intro');
      return;
    }
    navigate(`/experiences/become-a-host/${id}/photos`);
  }

  function handleNext() {
    if (screen === 'intro') {
      setScreen('picker');
      return;
    }
    if (!canProceedPicker) return;
    const title = selectedIndex !== null ? variants[selectedIndex].title : customTitle.trim();
    const description = selectedIndex !== null ? variants[selectedIndex].description : '';
    sessionStorage.setItem(
      'exp_listing_title',
      JSON.stringify({
        title,
        description,
        source: selectedIndex !== null ? 'template' : 'custom',
        variantId: selectedIndex !== null ? variants[selectedIndex].id : null,
      }),
    );
    navigate(`/experiences/become-a-host/${id}/review`);
  }

  const footerActive = screen === 'intro' || canProceedPicker;

  return (
    <div dir="rtl" className="exp-desc-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-desc-sidebar" aria-label="مراحل">
        <a href="/" className="exp-desc-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-desc-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-desc-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-desc-step${step.active ? ' exp-desc-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-desc-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-desc-main">
        <header className="exp-desc-topbar">
          <div className="exp-desc-topbar-right">
            <button type="button" className="exp-desc-back" onClick={handleBack} aria-label="بازگشت">
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-desc-step-meta">
              <span className="exp-desc-step-title">عنوان</span>
              <span className="exp-desc-step-count">مرحله ۷ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-desc-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-desc-content">
          {screen === 'intro' ? (
            <div className="exp-desc-intro">
              <div className="exp-desc-preview-wrap">
                <div className="exp-desc-preview-card">
                  <div className="exp-desc-skeleton">
                    <span className="exp-desc-line exp-desc-line--wide" />
                    <span className="exp-desc-line" />
                    <span className="exp-desc-line exp-desc-line--short" />
                    <span className="exp-desc-line" />
                  </div>
                </div>
                <div className="exp-desc-preview-avatar" aria-hidden>
                  {avatarLetter}
                </div>
              </div>
              <h1 className="exp-desc-intro-heading">یک تجربه اضافه کنید</h1>
            </div>
          ) : (
            <>
              <h1 className="exp-desc-heading">
                یکی را انتخاب کنید
                <br />
                یا خودتان بسازید
              </h1>
              <div className="exp-desc-grid">
                {variants.map((variant, index) => {
                  const selected = selectedIndex === index;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => selectCard(index)}
                      className={`exp-desc-card${selected ? ' exp-desc-card--selected' : ''}`}
                      aria-pressed={selected}
                    >
                      <span className="exp-desc-card-avatar">
                        <UserCircle size={32} color="#DDDDDD" strokeWidth={1.5} />
                      </span>
                      <span className="exp-desc-card-title">{variant.title}</span>
                      <span className="exp-desc-card-desc">{variant.description}</span>
                    </button>
                  );
                })}
              </div>
              <button type="button" className="exp-desc-custom-link" onClick={openCustomInput}>
                یا عنوان خودتان را بنویسید
              </button>
              {customOpen ? (
                <div className="exp-desc-custom-wrap">
                  <textarea
                    value={customTitle}
                    onChange={e => {
                      if (e.target.value.length <= MAX_CUSTOM_LENGTH) setCustomTitle(e.target.value);
                    }}
                    maxLength={MAX_CUSTOM_LENGTH}
                    dir="rtl"
                    className="exp-desc-textarea"
                    placeholder="عنوان تجربه خود را بنویسید..."
                    aria-label="عنوان سفارشی"
                    autoFocus
                  />
                  <p className={`exp-desc-char-count${atCustomLimit ? ' exp-desc-char-count--limit' : ''}`}>
                    {toPersianDigits(customTitle.length)}/{toPersianDigits(MAX_CUSTOM_LENGTH)}
                  </p>
                </div>
              ) : null}
            </>
          )}
        </main>

        <WizardFooterBar onNext={handleNext} nextDisabled={!footerActive} />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .exp-desc-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-desc-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-desc-logo { display: flex; align-items: center; justify-content: center; }
        .exp-desc-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-desc-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-desc-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-desc-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-desc-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-desc-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-desc-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-desc-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-desc-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-desc-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-desc-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-desc-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-desc-step-count { font-size: 15px; color: #717171; }
        .exp-desc-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-desc-save-exit:hover { background: #EBEBEB; }
        .exp-desc-content {
          width: 100%; max-width: 1300px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-desc-intro { display: flex; flex-direction: column; align-items: center; }
        .exp-desc-preview-wrap { position: relative; width: 100%; max-width: 380px; margin-bottom: 8px; }
        .exp-desc-preview-card {
          width: 100%; max-width: 380px; min-height: 220px; background: #FFFFFF; border-radius: 20px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.08); padding: 32px 28px 48px; margin: 0 auto;
        }
        .exp-desc-skeleton { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
        .exp-desc-line {
          display: block; height: 10px; border-radius: 9999px; background: #EBEBEB; width: 72%;
        }
        .exp-desc-line--wide { width: 88%; }
        .exp-desc-line--short { width: 48%; }
        .exp-desc-preview-avatar {
          width: 56px; height: 56px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 22px; font-weight: 800; display: flex; align-items: center; justify-content: center;
          margin: -28px auto 0; position: relative; z-index: 1; border: 3px solid #FFFFFF;
        }
        .exp-desc-intro-heading {
          font-size: 40px; font-weight: 800; color: #222222; margin: 32px 0 0; line-height: 1.2;
        }
        .exp-desc-heading {
          font-size: 34px; font-weight: 800; color: #222222; line-height: 1.3; margin: 0 0 48px;
        }
        .exp-desc-grid {
          display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; text-align: center;
        }
        .exp-desc-card {
          background: #FFFFFF; border: 1px solid #EBEBEB; border-radius: 20px; padding: 32px 24px;
          box-shadow: 0 4px 16px rgba(0,0,0,0.04); display: flex; flex-direction: column; align-items: center;
          cursor: pointer; font-family: inherit; transition: border-color .15s, box-shadow .15s;
        }
        .exp-desc-card:hover { border-color: #DDDDDD; box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
        .exp-desc-card:hover .exp-desc-card-title { color: #222222; }
        .exp-desc-card--selected {
          border-width: 2px; border-color: #222222; box-shadow: 0 8px 24px rgba(0,0,0,0.08);
        }
        .exp-desc-card-avatar {
          width: 64px; height: 64px; border-radius: 9999px; border: 2px solid #DDDDDD;
          display: inline-flex; align-items: center; justify-content: center; margin-bottom: 20px;
        }
        .exp-desc-card-title {
          font-size: 24px; font-weight: 800; color: #717171; line-height: 1.35; transition: color .15s;
        }
        .exp-desc-card--selected .exp-desc-card-title { color: #222222; }
        .exp-desc-card-desc { font-size: 14px; color: #B0B0B0; line-height: 1.5; margin-top: 12px; }
        .exp-desc-custom-link {
          margin-top: 40px; border: none; background: transparent; color: #222222; font-size: 16px;
          font-weight: 600; text-decoration: underline; cursor: pointer; font-family: inherit; padding: 0;
        }
        .exp-desc-custom-wrap { max-width: 720px; margin: 24px auto 0; text-align: right; }
        .exp-desc-textarea {
          width: 100%; min-height: 120px; padding: 20px; border: 1px solid #DDDDDD; border-radius: 12px;
          font-size: 18px; color: #222222; background: #FFFFFF; font-family: inherit; line-height: 1.5;
          resize: vertical; outline: none; box-sizing: border-box;
        }
        .exp-desc-textarea:focus { border-color: #222222; box-shadow: 0 0 0 3px rgba(34,34,34,0.08); }
        .exp-desc-char-count { margin: 12px 0 0; font-size: 14px; color: #717171; text-align: left; }
        .exp-desc-char-count--limit { color: #C13515; }
        @media (max-width: 960px) { .exp-desc-grid { grid-template-columns: 1fr; } }
        @media (max-width: 700px) {
          .exp-desc-content { padding-left: 20px; padding-right: 20px; }
          .exp-desc-intro-heading { font-size: 32px; }
          .exp-desc-heading { font-size: 28px; }
        }
      `}</style>
    </div>
  );
}
