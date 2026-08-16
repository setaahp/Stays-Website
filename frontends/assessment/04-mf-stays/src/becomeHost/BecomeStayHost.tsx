import React, { useEffect, useRef, useState, type ComponentType } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  IconBed,
  IconBox,
  IconBuilding,
  IconCalendarCheck,
  IconCastle,
  IconCheck,
  IconCity,
  IconCoffee,
  IconDroplet,
  IconHeart,
  IconHome,
  IconImage,
  IconLandmark,
  IconLuxury,
  IconMapPin,
  IconMinus,
  IconMountain,
  IconPlus,
  IconRefreshCw,
  IconSearch,
  IconShip,
  IconShirt,
  IconTent,
  IconTreePine,
  IconTrees,
  IconTruck,
  IconTv,
  IconUpload,
  IconUsers,
  IconUtensils,
  IconWarehouse,
  IconWifi,
  IconWind,
  IconX,
  IconZap,
  type IconProps,
} from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { uploadHostPhoto, type HostPhoto } from './uploadMedia';
import { publishBecomeListing } from './publish';
import { BhField, BhStepper, BhBrandMark, BhSuccess, BhStepMeta, BhIconSlot, BhPriceInput } from './shared';
import { BH_QUICK, useBhTransition } from './motion';
import { BhResumeListing } from './BhResumeListing';
import { useBecomeDraftGate } from './useBecomeDraftGate';

type IconComp = ComponentType<IconProps>;

type StaySnapshot = {
  phase: 'landing' | 'addressModal' | 'confirmModal' | 'wizard' | 'published';
  flowIndex: number;
  data: {
    address: string;
    country: string;
    street: string;
    addressLine2: string;
    plz: string;
    city: string;
    propertyType: string;
    spaceType: string;
    preciseLocation: boolean;
    guests: number;
    bedrooms: number;
    beds: number;
    bathrooms: number;
    amenities: string[];
    photos: HostPhoto[];
    title: string;
    highlights: string[];
    description: string;
    bookingMode: '' | 'approve' | 'instant';
    basePrice: string;
    weekendAdjust: number;
    discounts: { newListing: boolean; lastMinute: boolean; weekly: boolean; monthly: boolean };
    safety: string[];
  };
};


/* ---------------------------------------------------------
   {brand} — Become a Host · Accommodation
   A precise structural replica of Airbnb's Homes-hosting
   wizard, in {brand}' white/red visual identity.
--------------------------------------------------------- */


const PROPERTY_TYPES: { key: string; label: string; icon: IconComp }[] = [
  { key: "house", label: "خانه", icon: IconHome },
  { key: "apartment", label: "آپارتمان", icon: IconCity },
  { key: "bnb", label: "اقامتگاه صبحانه", icon: IconCoffee },
  { key: "boat", label: "قایق", icon: IconShip },
  { key: "cabin", label: "کلبه چوبی", icon: IconTent },
  { key: "camper", label: "کاروان", icon: IconTruck },
  { key: "castle", label: "قصر", icon: IconCastle },
  { key: "cave", label: "غار", icon: IconMountain },
  { key: "container", label: "کانتینر", icon: IconBox },
  { key: "dome", label: "گنبد", icon: IconLandmark },
  { key: "farm", label: "مزرعه", icon: IconWarehouse },
  { key: "guesthouse", label: "مهمان‌خانه", icon: IconHome },
  { key: "hotel", label: "هتل", icon: IconBuilding },
  { key: "treehouse", label: "خانه درختی", icon: IconTreePine },
  { key: "windmill", label: "آسیاب بادی", icon: IconWind },
  { key: "yurt", label: "یورت", icon: IconTent },
];

const SPACE_TYPES: { key: string; label: string; desc: string; icon: IconComp }[] = [
  { key: "entire", label: "کل مکان", desc: "مهمان‌ها کل فضا را در اختیار دارند.", icon: IconHome },
  { key: "room", label: "یک اتاق", desc: "مهمان‌ها اتاق خودشان را دارند، به‌علاوه دسترسی به فضاهای مشترک.", icon: IconBed },
  { key: "shared", label: "اتاق مشترک در هاستل", desc: "مهمان‌ها در اتاقی مشترک در هاستلی با کارکنان حاضر می‌خوابند.", icon: IconUsers },
];

const AMENITIES: { key: string; label: string; desc?: string; icon: IconComp }[] = [
  { key: "ac", label: "تهویه مطبوع", icon: IconWind },
  { key: "dryer", label: "خشک‌کن لباس", icon: IconRefreshCw },
  { key: "essentials", label: "لوازم ضروری", desc: "حوله، ملحفه، صابون و دستمال توالت", icon: IconBox },
  { key: "heating", label: "بخاری", icon: IconDroplet },
  { key: "hotwater", label: "آب گرم", icon: IconDroplet },
  { key: "kitchen", label: "آشپزخانه", icon: IconUtensils },
  { key: "tv", label: "تلویزیون", icon: IconTv },
  { key: "washer", label: "ماشین لباسشویی", icon: IconShirt },
  { key: "wifi", label: "اینترنت بی‌سیم", icon: IconWifi },
];

const HIGHLIGHTS: { key: string; label: string; icon: IconComp }[] = [
  { key: "rare", label: "کمیاب", icon: IconLuxury },
  { key: "rustic", label: "روستایی", icon: IconWarehouse },
  { key: "nature", label: "در دل طبیعت", icon: IconTrees },
  { key: "memorable", label: "به‌یادماندنی", icon: IconImage },
  { key: "romantic", label: "رمانتیک", icon: IconHeart },
  { key: "historic", label: "تاریخی", icon: IconLandmark },
];

const DISCOUNTS = [
  { key: "newListing", pct: "۲۰٪", title: "تخفیف آگهی جدید", desc: "۲۰٪ تخفیف روی ۳ رزرو اول" },
  { key: "lastMinute", pct: "۸٪", title: "تخفیف لحظه‌آخری", desc: "برای اقامت‌هایی که تا ۱۴ روز مانده به ورود رزرو می‌شوند" },
  { key: "weekly", pct: "۱۰٪", title: "تخفیف هفتگی", desc: "برای اقامت ۷ شب یا بیشتر" },
  { key: "monthly", pct: "۲۰٪", title: "تخفیف ماهانه", desc: "برای اقامت ۲۸ شب یا بیشتر" },
];

const FLOW = [
  { phase: 1, id: "intro1" },
  { phase: 1, id: "property-type" },
  { phase: 1, id: "space-type" },
  { phase: 1, id: "pin" },
  { phase: 1, id: "precise-location" },
  { phase: 1, id: "basics" },
  { phase: 2, id: "intro2" },
  { phase: 2, id: "amenities" },
  { phase: 2, id: "photos" },
  { phase: 2, id: "title" },
  { phase: 2, id: "highlights" },
  { phase: 2, id: "description" },
  { phase: 3, id: "intro3" },
  { phase: 3, id: "booking-settings" },
  { phase: 3, id: "pricing" },
  { phase: 3, id: "discounts" },
  { phase: 3, id: "safety" },
];

function IntroStep({ step, title, desc }: { step: number; title: string; desc: string }) {
  return (
    <div className="bh-tw-max-w-3xl bh-tw-mx-auto bh-tw-grid bh-tw-gap-10 bh-tw-items-center bh-tw-py-10">
      <div>
        <p className="bh-tw-text-sm bh-tw-font-semibold" style={{ color: 'var(--color-text-secondary)' }}>مرحله {step}</p>
        <h1 className="bh-tw-text-3xl bh-tw-font-extrabold bh-tw-mt-2 bh-tw-mb-5 bh-tw-leading-snug">{title}</h1>
        <p className="bh-tw-text-sm" style={{ color: 'var(--color-text-secondary)' }}>{desc}</p>
      </div>
      <div className="bh-tw-rounded-3xl bh-tw-h-64" style={{ background: 'var(--color-primary-soft)' }} />
    </div>
  );
}

export function BecomeStayHost() {
  const { m } = useI18n();
  const brand = m.brand.name;
  const navigate = useNavigate();
  const transition = useBhTransition(BH_QUICK);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [direction, setDirection] = useState(1);

  useEffect(() => {
    document.body.classList.add('become-host-open');
    document.body.classList.remove('become-host-chooser-lock');
    document.body.style.removeProperty('overflow');
    document.documentElement.style.removeProperty('overflow');
    return () => document.body.classList.remove('become-host-open');
  }, []);

  const [phase, setPhase] = useState<'landing' | 'addressModal' | 'confirmModal' | 'wizard' | 'published'>('landing');
  const [flowIndex, setFlowIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [data, setData] = useState({
    address: "",
    country: "ایران",
    street: "",
    addressLine2: "",
    plz: "",
    city: "",
    propertyType: "",
    spaceType: "",
    preciseLocation: true,
    guests: 4,
    bedrooms: 1,
    beds: 1,
    bathrooms: 1,
    amenities: [] as string[],
    photos: [] as HostPhoto[],
    title: "",
    highlights: [] as string[],
    description: "",
    bookingMode: '' as '' | 'approve' | 'instant',
    basePrice: "",
    weekendAdjust: 5,
    discounts: { newListing: true, lastMinute: true, weekly: true, monthly: true },
    safety: [] as string[],
  });
  const [addressAttempted, setAddressAttempted] = useState(false);
  const [addressTouched, setAddressTouched] = useState<Partial<Record<'country' | 'street' | 'plz' | 'city', boolean>>>({});

  const set = (patch: Record<string, unknown>) => setData((d) => ({ ...d, ...patch }));
  const screen = FLOW[flowIndex];
  const typeObj = PROPERTY_TYPES.find((p) => p.key === data.propertyType);
  const typeLabel = typeObj?.label || "اقامتگاه";

  /** Address confirmation rules (street/city were required; street often empty because landing only filled `address`). */
  const addressErrors = (() => {
    const errors: Partial<Record<'country' | 'street' | 'plz' | 'city', string>> = {};
    const country = data.country.trim();
    const street = data.street.trim();
    const city = data.city.trim();
    const plz = data.plz.trim().replace(/\s/g, '');

    if (!country) errors.country = 'کشور / منطقه الزامی است';
    if (!street) errors.street = 'آدرس خیابان الزامی است';
    else if (street.length < 3) errors.street = 'آدرس خیابان باید حداقل ۳ نویسه باشد';
    // addressLine2 — optional, no rule
    if (plz && !/^\d{10}$/.test(plz)) errors.plz = 'کد پستی باید ۱۰ رقم باشد (یا خالی بگذارید)';
    if (!city) errors.city = 'شهر الزامی است';
    else if (city.length < 2) errors.city = 'نام شهر باید حداقل ۲ نویسه باشد';
    return errors;
  })();

  const addressValid = Object.keys(addressErrors).length === 0;

  const showAddressError = (key: keyof typeof addressErrors) =>
    Boolean(addressErrors[key] && (addressAttempted || addressTouched[key]));

  const openAddressModal = () => {
    setData((d) => ({
      ...d,
      // Landing search stored in `address` only — copy into street so Next isn't blocked silently
      street: d.street.trim() || d.address.trim(),
    }));
    setAddressAttempted(false);
    setAddressTouched({});
    setPhase('addressModal');
  };

  const {
    ready: draftReady,
    showResume,
    draftMeta,
    saving: draftSaving,
    user,
    saveDraft,
    finishResume,
    startNew,
    clearDraft,
  } = useBecomeDraftGate<StaySnapshot>({
    kind: 'home',
    isMeaningful: () =>
      phase !== 'landing' ||
      Boolean(data.address.trim()) ||
      Boolean(data.street.trim()) ||
      data.photos.length > 0 ||
      Boolean(data.title.trim()),
    buildSnapshot: () => ({ phase, flowIndex, data }),
    applySnapshot: (snap) => {
      setPhase(snap.phase === 'published' ? 'wizard' : snap.phase);
      setFlowIndex(typeof snap.flowIndex === 'number' ? snap.flowIndex : 0);
      if (snap.data) setData((d) => ({ ...d, ...snap.data }));
    },
    getDisplay: () => ({
      title: data.title || typeLabel || 'پیش‌نویس اقامتگاه',
      subtitle:
        data.city || data.address
          ? [data.city, data.address].filter(Boolean).join(' · ')
          : phase === 'wizard'
            ? `مرحله ${flowIndex + 1} از ${FLOW.length}`
            : undefined,
      photo: data.photos[0]?.url ?? null,
    }),
  });

  const handleSaveAndExit = async () => {
    await saveDraft();
    navigate('/');
  };

  if (!draftReady) {
    return (
      <div className="bh-resume-loading" dir="rtl">
        در حال بارگذاری…
      </div>
    );
  }

  if (showResume) {
    return (
      <BhResumeListing
        userName={user?.full_name || ''}
        kind="home"
        draftTitle={draftMeta?.displayTitle || 'پیش‌نویس اقامتگاه'}
        draftSubtitle={draftMeta?.displaySubtitle}
        draftPhoto={draftMeta?.displayPhoto}
        onFinish={finishResume}
        onStartNew={startNew}
      />
    );
  }

  const toggleAmenity = (k: string) => set({ amenities: data.amenities.includes(k) ? data.amenities.filter((x) => x !== k) : [...data.amenities, k] });
  const toggleHighlight = (k: string) => {
    if (data.highlights.includes(k)) set({ highlights: data.highlights.filter((x) => x !== k) });
    else if (data.highlights.length < 2) set({ highlights: [...data.highlights, k] });
  };
  const toggleSafety = (k: string) => set({ safety: data.safety.includes(k) ? data.safety.filter((x) => x !== k) : [...data.safety, k] });

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/')).slice(0, 10 - data.photos.length);
    const mapped: HostPhoto[] = [];
    for (const f of files) {
      try { mapped.push(await uploadHostPhoto(f)); } catch { /* skip failed */ }
    }
    if (mapped.length) set({ photos: [...data.photos, ...mapped].slice(0, 10) });
    e.target.value = '';
  };
  const removePhoto = (i: number) => set({ photos: data.photos.filter((_, idx) => idx !== i) });

  const descPlaceholder = data.highlights.length
    ? `اقامتگاهی ${data.highlights.map((h) => HIGHLIGHTS.find((x) => x.key === h)?.label).join(" و ")} که لحظات به‌یادماندنی می‌سازد.`
    : "چه چیزی این اقامتگاه را خاص می‌کند؟";

  const canNext = () => {
    switch (screen?.id) {
      case "property-type": return !!data.propertyType;
      case "space-type": return !!data.spaceType;
      case "basics": return true;
      case "photos": return data.photos.length >= 5;
      case "title": return data.title.trim().length > 2;
      case "description": return data.description.trim().length >= 10;
      case "booking-settings": return !!data.bookingMode;
      case "pricing": return Number(data.basePrice) > 0;
      default: return true;
    }
  };

  const goNext = () => {
    if (flowIndex === FLOW.length - 1) {
      void (async () => {
        setPublishing(true);
        setPublishError(null);
        try {
          await publishBecomeListing({
            offering: 'home',
            title: data.title || typeLabel,
            description: data.description,
            city: data.city,
            country: data.country,
            address: [data.street, data.addressLine2].filter(Boolean).join('، '),
            property_type: data.propertyType || 'house',
            room_type: data.spaceType || 'entire',
            max_guests: data.guests,
            bedrooms: data.bedrooms,
            beds: data.beds,
            baths: data.bathrooms,
            price_per_night: Number(data.basePrice) || 0,
            instant_book: data.bookingMode === 'instant',
            amenities: data.amenities,
            photos: data.photos,
            extra_notes: data.highlights.join(','),
          });
          await clearDraft();
          setPhase('published');
        } catch (e) {
          setPublishError(e instanceof Error ? e.message : 'انتشار ناموفق بود');
        } finally {
          setPublishing(false);
        }
      })();
      return;
    }
    setDirection(1);
    setFlowIndex((i) => Math.min(FLOW.length - 1, i + 1));
  };
  const goBack = () => { setDirection(-1); setFlowIndex((i) => Math.max(0, i - 1)); };

  /* progress bar fill per phase (1,2,3) */
  const phaseCounts = [1, 2, 3].map((p) => FLOW.filter((s) => s.phase === p).length);
  const phaseFill = (p: number) => {
    const firstIdx = FLOW.findIndex((s) => s.phase === p);
    const count = phaseCounts[p - 1];
    if (flowIndex < firstIdx) return 0;
    if (flowIndex >= firstIdx + count) return 100;
    return ((flowIndex - firstIdx + 1) / count) * 100;
  };

  /* =============== LANDING =============== */
  if (phase === "landing") {
    return (
      <div dir="rtl" className="bh bh-stay-landing-page">
        <div className="bh-stay-landing">
          <div className="bh-stay-landing__copy">
            <BhBrandMark name={brand} />
            <h1 className="bh-stay-landing__title">آگهی خود را در {brand} بسازید</h1>
            <p className="bh-stay-landing__lead">ساختن یک آگهی خوب راحت است — بیایید با آدرستان شروع کنیم.</p>
            <div className="bh-stay-landing__search">
              <IconSearch size={16} style={{ color: 'var(--color-text-muted)' }} />
              <input
                value={data.address}
                onChange={(e) => set({ address: e.target.value })}
                placeholder="آدرس خود را وارد کنید"
                className="bh-stay-landing__search-input"
                onKeyDown={(e) => { if (e.key === "Enter" && data.address.trim()) openAddressModal(); }}
              />
            </div>
            {data.address.trim() && (
              <button type="button" onClick={openAddressModal} className="bh-stay-landing__cta">
                ادامه
              </button>
            )}
          </div>
          <div className="bh-stay-landing__preview" aria-hidden={false}>
            <div className="bh-stay-landing__listing-card">
              <div className="bh-stay-landing__listing-media" />
              <div className="bh-stay-landing__listing-body">
                <p className="bh-stay-landing__listing-title">{data.city ? `کل اقامتگاه در ${data.city}` : "کل اقامتگاه در تهران"}</p>
                <p className="bh-stay-landing__listing-meta">میزبانی توسط شما</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "addressModal") {
    return (
      <div dir="rtl" className="bh bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-p-6" style={{ background: "rgba(0,0,0,0.5)", fontFamily: 'var(--font-body)' }}>
        <div className="bh-tw-w-full bh-tw-max-w-lg bh-tw-rounded-3xl bh-tw-p-8" style={{ background: "#fff" }}>
          <h2 className="bh-tw-text-xl bh-tw-font-extrabold bh-tw-text-center bh-tw-mb-6">آدرس خود را تایید کنید</h2>
          <BhField
            label="کشور / منطقه"
            required
            value={data.country}
            onChange={(v) => set({ country: v })}
            onBlur={() => setAddressTouched((t) => ({ ...t, country: true }))}
            error={showAddressError('country') ? addressErrors.country : undefined}
          />
          <BhField
            label="آدرس خیابان"
            required
            value={data.street}
            onChange={(v) => set({ street: v })}
            onBlur={() => setAddressTouched((t) => ({ ...t, street: true }))}
            placeholder={data.address || 'مثلاً خیابان ولیعصر، پلاک ۱۲'}
            error={showAddressError('street') ? addressErrors.street : undefined}
          />
          <BhField
            label="آدرس تکمیلی (اختیاری)"
            value={data.addressLine2}
            onChange={(v) => set({ addressLine2: v })}
            placeholder="واحد، طبقه، …"
          />
          <BhField
            label="کد پستی"
            value={data.plz}
            onChange={(v) => set({ plz: v })}
            onBlur={() => setAddressTouched((t) => ({ ...t, plz: true }))}
            placeholder="اختیاری — ۱۰ رقم"
            error={showAddressError('plz') ? addressErrors.plz : undefined}
          />
          <BhField
            label="شهر"
            required
            value={data.city}
            onChange={(v) => set({ city: v })}
            onBlur={() => setAddressTouched((t) => ({ ...t, city: true }))}
            error={showAddressError('city') ? addressErrors.city : undefined}
          />
          {!addressValid && addressAttempted ? (
            <p className="bh-field__error" role="alert" style={{ marginBottom: 12 }}>
              لطفاً فیلدهای الزامی را کامل کنید تا بتوانید ادامه دهید.
            </p>
          ) : null}
          <button
            type="button"
            aria-disabled={!addressValid}
            onClick={() => {
              if (!addressValid) {
                setAddressAttempted(true);
                setAddressTouched({ country: true, street: true, plz: true, city: true });
                return;
              }
              setPhase('confirmModal');
            }}
            className="bh-tw-w-full bh-tw-py-3_5 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm bh-tw-mt-2"
            style={{
              background: addressValid ? 'var(--color-text)' : 'var(--color-border)',
              color: addressValid ? '#fff' : 'var(--color-text-muted)',
              cursor: addressValid ? 'pointer' : 'not-allowed',
            }}
          >
            بعدی
          </button>
        </div>
      </div>
    );
  }

  if (phase === "confirmModal") {
    return (
      <div dir="rtl" className="bh bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-p-6" style={{ background: "rgba(0,0,0,0.5)", fontFamily: 'var(--font-body)' }}>
                <div className="bh-tw-w-full bh-tw-max-w-md bh-tw-rounded-3xl bh-tw-p-8 bh-tw-text-center" style={{ background: "#fff" }}>
          <div className="bh-tw-w-16 bh-tw-h-16 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-mx-auto bh-tw-mb-5" style={{ background: 'var(--color-primary)' }}>
            <IconHome size={26} color="#fff" />
          </div>
          <h2 className="bh-tw-text-xl bh-tw-font-extrabold bh-tw-mb-2">آیا آدرس شما درست است؟</h2>
          <p className="bh-tw-text-sm bh-tw-mb-8" style={{ color: 'var(--color-text-secondary)' }}>{data.street}، {data.city}</p>
          <div className="bh-tw-flex bh-tw-items-center bh-tw-gap-3">
            <button type="button" onClick={() => setPhase("addressModal")} className="bh-tw-flex-1 bh-tw-py-3 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm" style={{ border: `1px solid var(--color-border)` }}>ویرایش آدرس</button>
            <button type="button" onClick={() => { setFlowIndex(0); setPhase("wizard"); }} className="bh-tw-flex-1 bh-tw-py-3 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm" style={{ background: 'var(--color-text)', color: "#fff" }}>بله، درست است</button>
          </div>
        </div>
      </div>
    );
  }

  /* =============== PUBLISHED =============== */
  if (phase === "published") {
    return (
      <BhSuccess
        title="آگهی شما ساخته شد!"
        lead={<>«{data.title || typeLabel}» در {brand} ثبت و منتشر شد.</>}
        primaryLabel="مشاهده آگهی‌ها"
        onPrimary={() => navigate('/host/listings')}
        secondaryLabel="بازگشت"
        onSecondary={() => navigate('/host/become')}
      />
    );
  }

  /* =============== WIZARD =============== */
  return (
    <div dir="rtl" className="bh bh-screen bh-tw-flex bh-tw-flex-col" style={{ background: "#fff", fontFamily: 'var(--font-body)', color: 'var(--color-text)' }}>
      
      <header className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-4">
        <BhBrandMark name={brand} />
        <BhStepMeta current={flowIndex + 1} total={FLOW.length} className="bh-xp__step-meta" />
        <div className="bh-tw-flex bh-tw-items-center bh-tw-gap-3">
          <button type="button" className="bh-btn bh-btn--ghost">راهنما؟</button>
          <button type="button" className="bh-btn bh-btn--ghost" onClick={() => void handleSaveAndExit()} disabled={draftSaving}>ذخیره و خروج</button>
        </div>
      </header>

      {screen.id !== "intro1" && screen.id !== "intro2" && screen.id !== "intro3" && (
        <div className="bh-tw-px-6 bh-tw-flex bh-tw-gap-2 bh-tw-mb-2">
          {[1, 2, 3].map((p) => (
            <div key={p} className="bh-tw-flex-1 bh-tw-h-1 bh-tw-rounded-full bh-tw-overflow-hidden" style={{ background: 'var(--color-border)' }}>
              <div className="bh-tw-h-full" style={{ width: `${phaseFill(p)}%`, background: 'var(--color-text)', transition: "width 300ms ease" }} />
            </div>
          ))}
        </div>
      )}

      <main className="bh-tw-flex-1 bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-px-6 bh-tw-py-8 bh-tw-overflow-y-auto">
        <AnimatePresence mode="sync" initial={false}>
          <motion.div key={flowIndex} initial={{ opacity: 0, x: direction * 36, scale: 0.985 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: direction * -28, scale: 0.99, position: 'absolute', width: '100%' }} transition={transition} className="bh-tw-w-full bh-tw-max-w-2xl">

          {screen.id === "intro1" && <IntroStep step={1} title="درباره‌ی اقامتگاه‌تان به ما بگویید" desc="در این مرحله، نوع ملک و اینکه مهمان‌ها کل مکان را رزرو می‌کنند یا فقط یک اتاق را می‌پرسیم. سپس موقعیت مکانی و تعداد مهمان‌ها را مشخص می‌کنید." />}
          {screen.id === "intro2" && <IntroStep step={2} title="اقامتگاه‌تان را متمایز کنید" desc="در این مرحله، امکاناتی که ارائه می‌دهید و حداقل ۵ عکس اضافه می‌کنید. سپس یک عنوان و توضیحات می‌نویسید." />}
          {screen.id === "intro3" && <IntroStep step={3} title="نهایی‌سازی و انتشار" desc="در نهایت، تنظیمات رزرو را انتخاب می‌کنید، قیمت‌گذاری می‌کنید و آگهی‌تان را منتشر می‌کنید." />}

          {screen.id === "property-type" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-8 bh-tw-text-center">کدام‌یک بهتر ملک شما را توصیف می‌کند؟</h2>
              <div className="bh-tile-grid bh-tile-grid--dense">
                {PROPERTY_TYPES.map(({ key, label, icon: Icon }) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => set({ propertyType: key })}
                    className={`bh-tile${data.propertyType === key ? ' is-selected' : ''}`}
                  >
                    <BhIconSlot>
                      <Icon size={16} />
                    </BhIconSlot>
                    <span className="bh-tile__label">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {screen.id === "space-type" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-8 bh-tw-text-center">مهمان‌ها چه نوع فضایی خواهند داشت؟</h2>
              <div className="bh-tw-space-y-3">
                {SPACE_TYPES.map(({ key, label, desc, icon: Icon }) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => set({ spaceType: key })}
                    className={`bh-tile bh-tile--row${data.spaceType === key ? ' is-selected' : ''}`}
                  >
                    <div className="bh-tile__text">
                      <p className="bh-tw-font-bold">{label}</p>
                      <p className="bh-tw-text-xs bh-tw-mt-1" style={{ color: 'var(--color-text-secondary)' }}>{desc}</p>
                    </div>
                    <BhIconSlot>
                      <Icon size={16} />
                    </BhIconSlot>
                  </button>
                ))}
              </div>
            </div>
          )}

          {screen.id === "pin" && (
            <div className="bh-tw-text-center">
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2">آیا پین در جای درستی قرار دارد؟</h2>
              <p className="bh-tw-text-sm bh-tw-mb-6" style={{ color: 'var(--color-text-secondary)' }}>آدرس شما فقط پس از ثبت رزرو با مهمان به اشتراک گذاشته می‌شود.</p>
              <div className="bh-tw-relative bh-tw-rounded-2xl bh-tw-h-64 bh-tw-overflow-hidden" style={{ background: 'var(--color-primary-soft)' }}>
                <div className="bh-tw-absolute bh-tw-top-4 bh-tw-right-4 bh-tw-left-4 bh-tw-flex bh-tw-items-center bh-tw-gap-2 bh-tw-rounded-full bh-tw-px-4 bh-tw-py-3" style={{ background: "#fff", boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
                  <IconMapPin size={16} style={{ color: 'var(--color-primary)' }} />
                  <span className="bh-tw-text-sm bh-tw-font-semibold">{data.city || "موقعیت مکانی شما"}</span>
                </div>
                <IconMapPin size={36} className="bh-tw-absolute bh-tw-top-1_2 bh-tw-left-1_2" style={{ transform: "translate(-50%, -100%)", color: 'var(--color-text)' }} fill={'var(--color-text)'} />
              </div>
            </div>
          )}

          {screen.id === "precise-location" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">مهمان‌ها موقعیت شما را چطور روی نقشه ببینند؟</h2>
              <p className="bh-tw-text-sm bh-tw-mb-6 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>ما آدرس شما را فقط پس از رزرو به اشتراک می‌گذاریم. تا آن زمان، موقعیت تقریبی نمایش داده می‌شود.</p>
              <div className="bh-tw-relative bh-tw-rounded-2xl bh-tw-h-56 bh-tw-overflow-hidden bh-tw-mb-4" style={{ background: 'var(--color-primary-soft)' }}>
                <IconMapPin size={32} className="bh-tw-absolute bh-tw-top-1_2 bh-tw-left-1_2" style={{ transform: "translate(-50%, -100%)", color: 'var(--color-text)' }} fill={'var(--color-text)'} />
              </div>
              <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-rounded-xl bh-tw-p-4" style={{ border: `1px solid var(--color-border)` }}>
                <div>
                  <p className="bh-tw-font-bold bh-tw-text-sm">نمایش موقعیت دقیق</p>
                  <p className="bh-tw-text-xs bh-tw-mt-1" style={{ color: 'var(--color-text-secondary)' }}>به مهمان‌ها اجازه دهید موقعیت دقیق را پیش از رزرو ببینند.</p>
                </div>
                <button type="button" onClick={() => set({ preciseLocation: !data.preciseLocation })} className="bh-tw-w-11 bh-tw-h-6 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-px-0_5 bh-tw-shrink-0" style={{ background: data.preciseLocation ? 'var(--color-text)' : 'var(--color-border)', justifyContent: data.preciseLocation ? "flex-start" : "flex-end" }}>
                  <div className="bh-tw-w-5 bh-tw-h-5 bh-tw-rounded-full bh-tw-bg-white" />
                </button>
              </div>
            </div>
          )}

          {screen.id === "basics" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-1 bh-tw-text-center">مقداری اطلاعات پایه درباره‌ی ملک‌تان بگویید</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>جزئیات بیشتر مثل نوع تخت را بعداً اضافه می‌کنید.</p>
              <BhStepper label="مهمان" value={data.guests} onChange={(v) => set({ guests: v })} min={1} />
              <BhStepper label="اتاق خواب" value={data.bedrooms} onChange={(v) => set({ bedrooms: v })} min={0} />
              <BhStepper label="تخت" value={data.beds} onChange={(v) => set({ beds: v })} min={1} />
              <BhStepper label="سرویس بهداشتی" value={data.bathrooms} onChange={(v) => set({ bathrooms: v })} min={1} />
            </div>
          )}

          {screen.id === "amenities" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">به مهمان‌ها بگویید چه امکاناتی در اقامتگاه‌تان پیدا می‌کنند</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>می‌توانید پس از انتشار آگهی، امکانات بیشتری اضافه کنید.</p>
              <p className="bh-tw-font-bold bh-tw-text-sm bh-tw-mb-3">اصلی</p>
              <div className="bh-tile-grid">
                {AMENITIES.map(({ key, label, desc, icon: Icon }) => {
                  const selected = data.amenities.includes(key);
                  return (
                    <button type="button" key={key} onClick={() => toggleAmenity(key)} className={`bh-tile${selected ? ' is-selected' : ''}`}>
                      <BhIconSlot>
                        <Icon size={16} />
                      </BhIconSlot>
                      <span className="bh-tile__label">{label}</span>
                      {desc ? <span className="bh-tw-text-xs" style={{ color: 'var(--color-text-muted)' }}>{desc}</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {screen.id === "photos" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">چند عکس از {typeLabel}‌تان اضافه کنید</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>حداقل ۵ عکس لازم دارید. بعداً هم می‌توانید عکس اضافه یا تغییر دهید.</p>
              <div onClick={() => fileInputRef.current?.click()} className="bh-tw-rounded-2xl bh-tw-flex bh-tw-flex-col bh-tw-items-center bh-tw-justify-center bh-tw-py-12 bh-tw-cursor-pointer" style={{ border: `2px dashed var(--color-border)` }}>
                <IconUpload size={26} style={{ color: 'var(--color-primary)' }} />
                <p className="bh-tw-mt-3 bh-tw-text-sm bh-tw-font-semibold">افزودن عکس</p>
                <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => void handleFiles(e)} />
              </div>
              {data.photos.length > 0 && (
                <div className="bh-tw-grid bh-tw-grid-cols-5 bh-tw-gap-2 bh-tw-mt-5">
                  {data.photos.map((p, i) => (
                    <div key={i} className="bh-tw-relative bh-tw-rounded-lg bh-tw-overflow-hidden bh-tw-h-16" style={{ border: `1px solid var(--color-border)` }}>
                      <img src={p.url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt="" />
                      <button type="button" onClick={() => removePhoto(i)} className="bh-tw-absolute bh-tw-top-0_5 bh-tw-left-0_5 bh-tw-w-4 bh-tw-h-4 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}><IconX size={8} /></button>
                    </div>
                  ))}
                </div>
              )}
              <p className="bh-tw-text-xs bh-tw-mt-3 bh-tw-text-center" style={{ color: 'var(--color-text-muted)' }}>{data.photos.length} از ۵ عکس</p>
            </div>
          )}

          {screen.id === "title" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">حالا بیایید برای {typeLabel}‌تان یک عنوان بسازیم</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>عنوان‌های کوتاه بهترند. بعداً هم می‌توانید تغییرش دهید.</p>
              <textarea
                value={data.title}
                onChange={(e) => set({ title: e.target.value.slice(0, 50) })}
                rows={3}
                placeholder="عنوان اقامتگاه"
                className="bh-tw-w-full bh-tw-rounded-2xl bh-tw-p-4 bh-tw-text-lg bh-tw-font-semibold bh-tw-outline-none"
                style={{ border: `1px solid var(--color-border)` }}
              />
              <p className="bh-tw-text-xs bh-tw-mt-2" style={{ color: 'var(--color-text-muted)' }}>{data.title.length}/۵۰</p>
            </div>
          )}

          {screen.id === "highlights" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">حالا بیایید {typeLabel}‌تان را توصیف کنیم</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>تا ۲ ویژگی برجسته انتخاب کنید. از این‌ها برای شروع توضیحات‌تان استفاده می‌کنیم.</p>
              <div className="bh-tw-flex bh-tw-gap-3 bh-tw-justify-center">
                {HIGHLIGHTS.map(({ key, label, icon: Icon }) => {
                  const selected = data.highlights.includes(key);
                  return (
                    <button type="button" key={key} onClick={() => toggleHighlight(key)} className="bh-tw-flex bh-tw-items-center bh-tw-gap-2 bh-tw-rounded-full bh-tw-px-5 bh-tw-py-3 bh-tw-text-sm bh-tw-font-semibold" style={{ border: `1.5px solid ${selected ? 'var(--color-text)' : 'var(--color-border)'}` }}>
                      <Icon size={16} />{label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {screen.id === "description" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">توضیحات خود را بسازید</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>چیزی که اقامتگاه شما را خاص می‌کند را بیان کنید.</p>
              <textarea
                value={data.description}
                onChange={(e) => set({ description: e.target.value.slice(0, 500) })}
                rows={8}
                placeholder={descPlaceholder}
                className="bh-tw-w-full bh-tw-rounded-2xl bh-tw-p-4 bh-tw-text-sm bh-tw-outline-none"
                style={{ border: `1px solid var(--color-border)` }}
              />
              <p className="bh-tw-text-xs bh-tw-mt-2" style={{ color: 'var(--color-text-muted)' }}>{data.description.length}/۵۰۰</p>
            </div>
          )}

          {screen.id === "booking-settings" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">تنظیمات رزرو خود را انتخاب کنید</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>هر زمان می‌توانید این را تغییر دهید.</p>
              <div className="bh-tw-space-y-3">
                <button type="button" onClick={() => set({ bookingMode: "approve" })} className={`bh-tile bh-tile--row${data.bookingMode === "approve" ? ' is-selected' : ''}`}>
                  <div className="bh-tile__text">
                    <p className="bh-tw-font-bold">تایید ۵ رزرو اول</p>
                    <p className="bh-tw-text-xs bh-tw-mt-1" style={{ color: 'var(--color-primary)' }}>پیشنهادی</p>
                    <p className="bh-tw-text-xs bh-tw-mt-1" style={{ color: 'var(--color-text-secondary)' }}>ابتدا درخواست‌های رزرو را بررسی کنید، سپس به رزرو آنی سوییچ کنید تا مهمان‌ها خودکار رزرو کنند.</p>
                  </div>
                  <BhIconSlot>
                    <IconCalendarCheck size={16} />
                  </BhIconSlot>
                </button>
                <button type="button" onClick={() => set({ bookingMode: "instant" })} className={`bh-tile bh-tile--row${data.bookingMode === "instant" ? ' is-selected' : ''}`}>
                  <div className="bh-tile__text">
                    <p className="bh-tw-font-bold">رزرو آنی</p>
                    <p className="bh-tw-text-xs bh-tw-mt-1" style={{ color: 'var(--color-text-secondary)' }}>به مهمان‌ها اجازه دهید به‌صورت خودکار رزرو کنند.</p>
                  </div>
                  <BhIconSlot>
                    <IconZap size={16} />
                  </BhIconSlot>
                </button>
              </div>
            </div>
          )}

          {screen.id === "pricing" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">حالا، قیمت خود را تعیین کنید</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>این پیشنهادها بر اساس تقاضای مهمان برای آگهی‌های مشابه است.</p>
              <div className="bh-tw-rounded-2xl bh-tw-p-5 bh-tw-mb-4" style={{ border: `1px solid var(--color-border)` }}>
                <p className="bh-tw-text-xs bh-tw-font-semibold bh-tw-mb-2" style={{ color: 'var(--color-text-secondary)' }}>قیمت پایه</p>
                <BhPriceInput
                  value={data.basePrice}
                  onChange={(v) => set({ basePrice: v })}
                  size="lg"
                  embedded
                />
              </div>
              <div className="bh-tw-rounded-2xl bh-tw-p-5 bh-tw-flex bh-tw-items-center bh-tw-justify-between" style={{ border: `1px solid var(--color-border)` }}>
                <div>
                  <p className="bh-tw-text-xs bh-tw-font-semibold bh-tw-mb-2" style={{ color: 'var(--color-text-secondary)' }}>تعدیل آخر هفته</p>
                  <p className="bh-tw-text-2xl bh-tw-font-extrabold">+{data.weekendAdjust}٪</p>
                </div>
                <div className="bh-tw-flex bh-tw-items-center bh-tw-gap-3">
                  <button type="button" onClick={() => set({ weekendAdjust: Math.max(0, data.weekendAdjust - 1) })} className="bh-tw-w-8 bh-tw-h-8 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconMinus size={14} /></button>
                  <button type="button" onClick={() => set({ weekendAdjust: data.weekendAdjust + 1 })} className="bh-tw-w-8 bh-tw-h-8 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconPlus size={14} /></button>
                </div>
              </div>
              {Number(data.basePrice) > 0 && (
                <p className="bh-tw-text-xs bh-tw-mt-3 bh-tw-text-center" style={{ color: 'var(--color-text-muted)' }}>
                  {Math.round(Number(data.basePrice) * (1 + data.weekendAdjust / 100)).toLocaleString("fa-IR")} تومان برای جمعه و شنبه
                </p>
              )}
            </div>
          )}

          {screen.id === "discounts" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">تخفیف اضافه کنید</h2>
              <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>به آگهی‌تان کمک کنید زودتر دیده شود و اولین نظرات را کسب کنید.</p>
              <div className="bh-tw-space-y-3">
                {DISCOUNTS.map((d) => {
                  const checked = data.discounts[d.key as keyof typeof data.discounts];
                  return (
                    <button type="button" key={d.key} onClick={() => set({ discounts: { ...data.discounts, [d.key]: !checked } })} className="bh-tw-w-full bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-rounded-2xl bh-tw-p-4" style={{ border: `1px solid var(--color-border)` }}>
                      <div className="bh-tw-flex bh-tw-items-center bh-tw-gap-4">
                        <span className="bh-tw-w-12 bh-tw-h-12 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-font-extrabold bh-tw-text-sm bh-tw-shrink-0" style={{ border: `1.5px solid var(--color-text)` }}>{d.pct}</span>
                        <span className="bh-tw-text-right">
                          <p className="bh-tw-font-bold bh-tw-text-sm">{d.title}</p>
                          <p className="bh-tw-text-xs" style={{ color: 'var(--color-text-secondary)' }}>{d.desc}</p>
                        </span>
                      </div>
                      <span className="bh-tw-w-6 bh-tw-h-6 bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-shrink-0" style={{ background: checked ? 'var(--color-text)' : "#fff", border: `1.5px solid ${checked ? 'var(--color-text)' : 'var(--color-border)'}` }}>
                        {checked && <IconCheck size={14} color="#fff" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {screen.id === "safety" && (
            <div>
              <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-6 bh-tw-text-center">جزئیات ایمنی را به اشتراک بگذارید</h2>
              <p className="bh-tw-font-bold bh-tw-text-sm bh-tw-mb-3">آیا اقامتگاه شما هرکدام از این‌ها را دارد؟</p>
              <div className="bh-tw-space-y-3 bh-tw-mb-8">
                {[
                  { key: "camera", label: "دوربین امنیتی بیرونی" },
                  { key: "noise", label: "دستگاه سنجش دسیبل صدا" },
                  { key: "weapon", label: "وجود سلاح در ملک" },
                ].map((s) => (
                  <label key={s.key} className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-rounded-xl bh-tw-p-4 bh-tw-cursor-pointer" style={{ border: `1px solid var(--color-border)` }}>
                    <span className="bh-tw-text-sm bh-tw-font-medium">{s.label}</span>
                    <input type="checkbox" checked={data.safety.includes(s.key)} onChange={() => toggleSafety(s.key)} />
                  </label>
                ))}
              </div>
              <div className="bh-tw-rounded-xl bh-tw-p-4 bh-tw-text-xs bh-tw-leading-6" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary-hover)' }}>
                <p className="bh-tw-font-bold bh-tw-mb-2 bh-tw-text-sm">نکات مهم</p>
                دوربین‌هایی که فضای داخلی را رصد می‌کنند حتی در حالت خاموش مجاز نیستند. همه‌ی دوربین‌های بیرونی باید اعلام شوند. لطفاً از قوانین محلی و سیاست‌های {brand} پیروی کنید.
              </div>
            </div>
          )}

        </motion.div>


        </AnimatePresence>
      </main>

      {publishError ? <p className="bh-text-xs" style={{ color: 'var(--color-primary)', textAlign: 'center', padding: '0.5rem' }}>{publishError}</p> : null}
      <footer className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-4" style={{ borderTop: `1px solid var(--color-border)` }}>
        <button type="button" onClick={goBack} disabled={flowIndex === 0} className="bh-tw-text-sm bh-tw-font-semibold bh-tw-px-4 bh-tw-py-2_5 bh-tw-rounded-full" style={{ color: flowIndex === 0 ? 'var(--color-text-muted)' : 'var(--color-text)' }}>
          قبلی
        </button>
        <button type="button" onClick={goNext} disabled={!canNext() || publishing} className="bh-tw-flex bh-tw-items-center bh-tw-gap-1 bh-tw-text-sm bh-tw-font-bold bh-tw-px-8 bh-tw-py-3 bh-tw-rounded-full" style={{ background: canNext() ? 'var(--color-text)' : 'var(--color-border)', color: canNext() ? "#fff" : 'var(--color-text-muted)' }}>
          {publishing ? 'در حال انتشار…' : screen.id === "safety" ? "ایجاد آگهی" : "بعدی"}
        </button>
      </footer>
    </div>
  );
}
