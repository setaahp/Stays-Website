import React, { useEffect, useRef, useState, type ComponentType } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  IconCamera,
  IconCheck,
  IconChefHat,
  IconChevronLeft,
  IconChevronRight,
  IconClipboardList,
  IconDumbbell,
  IconHeartHandshake,
  IconImage,
  IconList,
  IconMapPin,
  IconMinus,
  IconPlus,
  IconScissors,
  IconSoup,
  IconSparkles,
  IconUpload,
  IconUser,
  IconUtensils,
  IconWellness,
  IconX,
  type IconProps,
} from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { uploadHostPhoto, type HostPhoto } from './uploadMedia';
import { publishBecomeListing } from './publish';
import { BhField, BhBigChoice, BhToggleRow, BhBrandMark, BhSuccess, BhStepMeta, BhIconSlot, BhPriceInput } from './shared';
import { BH_QUICK, useBhTransition } from './motion';
import { BhResumeListing } from './BhResumeListing';
import { useBecomeDraftGate } from './useBecomeDraftGate';

type IconComp = ComponentType<IconProps>;

type ServiceSnapshot = {
  phase: 'category' | 'city' | 'wizard' | 'publish' | 'published';
  category: string;
  city: string;
  wIndex: number;
  data: {
    years: number;
    experience: string;
    degree: string;
    country: string;
    street: string;
    addressLine2: string;
    locationMode: ('travel' | 'meet')[];
    confirmedAddress: null | { street: string; plz: string; city: string; name: string };
    photos: HostPhoto[];
    offerings: { photoIdx: number | null; title: string; description: string; price: string; guestLimit: string; duration: string }[];
    hours: string[];
    discounts: { limitedTime: boolean; earlyBird: boolean; largeGroup: boolean };
    transporting: '' | 'yes' | 'no';
    agreed: boolean;
    serviceTitle: string;
  };
};


/* ---------------------------------------------------------
   {brand} — Become a Host · Service
   A precise structural replica of Airbnb's Service-hosting
   wizard, in {brand}' white/red visual identity.
--------------------------------------------------------- */


const CATEGORIES: { key: string; label: string; icon: IconComp }[] = [
  { key: "catering", label: "پذیرایی", icon: IconUtensils },
  { key: "chef", label: "سرآشپز", icon: IconChefHat },
  { key: "hair", label: "آرایش مو", icon: IconScissors },
  { key: "makeup", label: "آرایش صورت", icon: IconSparkles },
  { key: "massage", label: "ماساژ", icon: IconHeartHandshake },
  { key: "training", label: "مربی شخصی", icon: IconDumbbell },
  { key: "photography", label: "عکاسی", icon: IconCamera },
  { key: "meals", label: "غذای آماده", icon: IconSoup },
  { key: "spa", label: "خدمات اسپا", icon: IconWellness },
];

const NAV_ICONS: { phase: number; icon: IconComp; label?: string }[] = [
  { phase: 1, icon: IconUser },
  { phase: 2, icon: IconMapPin },
  { phase: 3, icon: IconImage },
  { phase: 4, icon: IconList },
  { phase: 5, icon: IconClipboardList },
  { phase: 6, icon: IconCamera },
];

const WIZARD = [
  { phase: 1, id: "about-years" },
  { phase: 1, id: "about-qualifications" },
  { phase: 1, id: "about-address" },
  { phase: 2, id: "location-choice" },
  { phase: 3, id: "photos" },
  { phase: 4, id: "offerings-intro" },
  { phase: 4, id: "offerings-list" },
  { phase: 4, id: "business-hours" },
  { phase: 4, id: "discounts" },
  { phase: 5, id: "legal" },
  { phase: 6, id: "service-title" },
];

function toman(n: string | number) { return Number(n || 0).toLocaleString("fa-IR"); }

export function BecomeServiceHost() {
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

  const [phase, setPhase] = useState<'category' | 'city' | 'wizard' | 'publish' | 'published'>('category');
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [wIndex, setWIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const offeringPhotoRef = useRef<HTMLInputElement>(null);

  const [data, setData] = useState({
    years: 3,
    experience: "",
    degree: "",
    country: "ایران",
    street: "",
    addressLine2: "",
    locationMode: [] as ('travel' | 'meet')[], // 'travel' | 'meet'
    confirmedAddress: null as null | { street: string; plz: string; city: string; name: string },
    photos: [] as HostPhoto[],
    offerings: [] as { photoIdx: number | null; title: string; description: string; price: string; guestLimit: string; duration: string }[],
    hours: ["شنبه تا چهارشنبه · ۹:۰۰ – ۱۷:۰۰"] as string[],
    discounts: { limitedTime: false, earlyBird: false, largeGroup: false },
    transporting: '' as '' | 'yes' | 'no',
    agreed: false,
    serviceTitle: "",
  });
  const [confirmModal, setConfirmModal] = useState(false);
  const [confirmDraft, setConfirmDraft] = useState({ street: "", plz: "", city: "", name: "" });
  const [offeringModal, setOfferingModal] = useState<null | { sub: number; draft: { photoIdx: number | null; title: string; description: string; price: string; guestLimit: string; duration: string } }>(null);

  const set = (patch: Record<string, unknown>) => setData((d) => ({ ...d, ...patch }));
  const screen = WIZARD[wIndex];
  const catObj = CATEGORIES.find((c) => c.key === category);
  const CatIcon = catObj?.icon || IconCamera;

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
  } = useBecomeDraftGate<ServiceSnapshot>({
    kind: 'service',
    isMeaningful: () =>
      phase !== 'category' ||
      Boolean(category) ||
      Boolean(city.trim()) ||
      data.photos.length > 0 ||
      Boolean(data.serviceTitle.trim()),
    buildSnapshot: () => ({ phase, category, city, wIndex, data }),
    applySnapshot: (snap) => {
      setPhase(snap.phase === 'published' ? 'wizard' : snap.phase);
      setCategory(snap.category || '');
      setCity(snap.city || '');
      setWIndex(typeof snap.wIndex === 'number' ? snap.wIndex : 0);
      if (snap.data) setData((d) => ({ ...d, ...snap.data }));
    },
    getDisplay: () => ({
      title: data.serviceTitle || catObj?.label || 'پیش‌نویس سرویس',
      subtitle: city || (phase === 'wizard' ? `مرحله ${wIndex + 1} از ${WIZARD.length}` : undefined),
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
        kind="service"
        draftTitle={draftMeta?.displayTitle || 'پیش‌نویس سرویس'}
        draftSubtitle={draftMeta?.displaySubtitle}
        draftPhoto={draftMeta?.displayPhoto}
        onFinish={finishResume}
        onStartNew={startNew}
      />
    );
  }

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/')).slice(0, 20 - data.photos.length);
    const mapped: HostPhoto[] = [];
    for (const f of files) {
      try { mapped.push(await uploadHostPhoto(f)); } catch { /* skip failed */ }
    }
    if (mapped.length) set({ photos: [...data.photos, ...mapped].slice(0, 20) });
    e.target.value = '';
  };
  const removePhoto = (i: number) => set({ photos: data.photos.filter((_, idx) => idx !== i) });

  const toggleLocationMode = (m: 'travel' | 'meet') => {
    const has = data.locationMode.includes(m);
    set({ locationMode: has ? data.locationMode.filter((x) => x !== m) : [...data.locationMode, m] });
  };

  const openAddOffering = () => setOfferingModal({ sub: 0, draft: { photoIdx: null, title: "", description: "", price: "", guestLimit: "", duration: "" } });
  const closeOfferingModal = () => setOfferingModal(null);
  const saveOffering = () => {
    if (!offeringModal) return;
    set({ offerings: [...data.offerings, offeringModal.draft] });
    closeOfferingModal();
  };
  const removeOffering = (i: number) => set({ offerings: data.offerings.filter((_, idx) => idx !== i) });

  const suggestions = catObj ? [
    `لحظه‌های هنری ${catObj.label} با شما`,
    `جلسات خلاقانه‌ی ${catObj.label}`,
    `سبک مدرن ${catObj.label} با شما`,
  ] : [];

  const canNext = () => {
    switch (screen?.id) {
      case "about-address": return data.street.trim().length > 0;
      case "location-choice": return data.locationMode.length > 0 && (!data.locationMode.includes("meet") || data.confirmedAddress);
      case "photos": return data.photos.length >= 5;
      case "offerings-list": return data.offerings.length >= 1;
      case "legal": return data.transporting && data.agreed;
      case "service-title": return data.serviceTitle.trim().length > 2;
      default: return true;
    }
  };

  const goNext = () => {
    if (wIndex === WIZARD.length - 1) { setPhase("publish"); return; }
    setDirection(1); setWIndex((i) => Math.min(WIZARD.length - 1, i + 1));
  };
  const goBack = () => {
    if (wIndex === 0) { setPhase("city"); return; }
    setDirection(-1); setWIndex((i) => Math.max(0, i - 1));
  };

  /* =============== CATEGORY =============== */
  if (phase === "category") {
    return (
      <div dir="rtl" className="bh bh-screen bh-tw-px-6 bh-tw-py-16" style={{ background: "#fff", fontFamily: 'var(--font-body)', color: 'var(--color-text)' }}>
                <div className="bh-tw-max-w-4xl bh-tw-mx-auto">
          <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-mb-16">
            <BhBrandMark name={brand} />
            <button type="button" className="bh-btn bh-btn--ghost" onClick={() => navigate('/host/become')}>بازگشت</button>
          </div>
          <h1 className="bh-tw-text-3xl bh-tw-font-extrabold bh-tw-text-center bh-tw-mb-14">کدام سرویس را ارائه می‌دهید؟</h1>
          <div className="bh-tile-grid bh-tile-grid--dense">
            {CATEGORIES.map(({ key, label, icon: Icon }) => (
              <button type="button"
                key={key}
                onClick={() => { setCategory(key); setPhase("city"); }}
                className="bh-tile"
              >
                <BhIconSlot>
                  <Icon size={16} />
                </BhIconSlot>
                <span className="bh-tile__label">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* =============== CITY =============== */
  if (phase === "city") {
    return (
      <div dir="rtl" className="bh bh-tw-px-6 bh-tw-py-10" style={{ background: "#fff", fontFamily: 'var(--font-body)', color: 'var(--color-text)' }}>
                <div className="bh-tw-max-w-4xl bh-tw-mx-auto">
          <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-mb-16">
            <button type="button" onClick={() => setPhase("category")} className="bh-tw-text-sm bh-tw-font-semibold bh-tw-px-4 bh-tw-py-2 bh-tw-rounded-full" style={{ border: `1px solid var(--color-border)` }}>بازگشت</button>
          </div>
          <div className="bh-tw-grid bh-tw-gap-10 bh-tw-items-center">
            <div>
              <h1 className="bh-tw-text-3xl bh-tw-font-extrabold bh-tw-mb-8 bh-tw-leading-snug">کجا سرویس خود را ارائه می‌دهید؟</h1>
              <div className="bh-tw-flex bh-tw-items-center bh-tw-rounded-2xl bh-tw-px-4 bh-tw-py-3" style={{ border: `1px solid var(--color-border)` }}>
                <IconMapPin size={16} style={{ color: 'var(--color-text-muted)' }} />
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="نام شهر را وارد کنید"
                  className="bh-tw-flex-1 bh-tw-outline-none bh-tw-bg-transparent bh-tw-px-3 bh-tw-text-sm"
                />
              </div>
            </div>
            <div className="bh-tw-rounded-3xl bh-tw-p-10 bh-tw-flex bh-tw-flex-col bh-tw-items-center bh-tw-text-center" style={{ border: `1px solid var(--color-border)` }}>
              <div className="bh-tw-w-12 bh-tw-h-12 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-mb-6" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary)' }}>
                <BhIconSlot>
                  <CatIcon size={16} />
                </BhIconSlot>
              </div>
              <p className="bh-tw-font-extrabold bh-tw-text-xl">{catObj?.label}</p>
            </div>
          </div>
          <div className="bh-tw-flex bh-tw-justify-end bh-tw-mt-14">
            <button type="button"
              disabled={!city}
              onClick={() => { setWIndex(0); setPhase("wizard"); }}
              className="bh-tw-px-8 bh-tw-py-3 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm"
              style={{ background: city ? 'var(--color-primary)' : 'var(--color-border)', color: city ? "#fff" : 'var(--color-text-muted)' }}
            >
              بعدی
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* =============== PUBLISH =============== */
  if (phase === "publish") {
    const sections = [
      { label: "درباره شما", value: data.street || "—" },
      { label: "موقعیت مکانی", value: data.locationMode.length ? (data.locationMode.includes("meet") && data.confirmedAddress ? `تا ۱ ساعتی ${data.confirmedAddress.city || city}` : "تعیین شده") : "—" },
      { label: "عکس‌ها", value: `${data.photos.length} عکس` },
      { label: "پیشنهادها", value: `${data.offerings.length} پیشنهاد` },
      { label: "جزئیات", value: data.transporting === "yes" ? "شامل جابه‌جایی" : "بدون جابه‌جایی" },
      { label: "سرویس", value: data.serviceTitle || "—" },
    ];
    return (
      <div dir="rtl" className="bh bh-tw-px-6 bh-tw-py-10" style={{ background: 'var(--color-secondary)', fontFamily: 'var(--font-body)', color: "#fff" }}>
                <div className="bh-tw-max-w-5xl bh-tw-mx-auto">
          <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-mb-10">
            <BhBrandMark name={brand} />
            <button type="button" className="bh-tw-text-sm bh-tw-font-semibold bh-tw-px-4 bh-tw-py-2 bh-tw-rounded-full" style={{ border: "1px solid rgba(255,255,255,0.25)" }} onClick={() => void handleSaveAndExit()} disabled={draftSaving}>ذخیره و خروج</button>
          </div>
          <h1 className="bh-tw-text-3xl bh-tw-font-extrabold bh-tw-mb-2">آگهی خود را منتشر کنید</h1>
          <p className="bh-tw-text-sm bh-tw-mb-10" style={{ color: "#B3B3B3" }}>
            اگر آگهی شما شرایط لازم را داشته باشد به شما اطلاع می‌دهیم؛ انتشار آن حدود یک هفته طول می‌کشد.
          </p>
          <div className="bh-tw-grid bh-tw-gap-10">
            <div className="bh-tw-space-y-3">
              {sections.map((s) => (
                <div key={s.label} className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-rounded-xl bh-tw-px-5 bh-tw-py-4" style={{ background: '#2b2b2b' }}>
                  <span className="bh-tw-font-semibold bh-tw-text-sm">{s.label}</span>
                  <span className="bh-tw-text-xs" style={{ color: "#B3B3B3" }}>{s.value}</span>
                </div>
              ))}
            </div>
            <div className="bh-tw-rounded-3xl bh-tw-overflow-hidden" style={{ background: '#2b2b2b' }}>
              <div className="bh-tw-h-56 bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ background: 'var(--color-primary-hover)' }}>
                {data.offerings[0]?.photoIdx !== null && data.offerings[0] && data.photos[data.offerings[0].photoIdx] ? (
                  <img src={data.photos[data.offerings[0].photoIdx].url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt="" />
                ) : (
                  <IconImage size={40} style={{ color: "rgba(255,255,255,0.5)" }} />
                )}
              </div>
              <div className="bh-tw-p-6">
                <p className="bh-tw-text-xs bh-tw-mb-2" style={{ color: 'var(--color-primary)' }}>{catObj?.label}</p>
                <h3 className="bh-tw-font-extrabold bh-tw-text-xl bh-tw-leading-snug">{data.serviceTitle || "عنوان سرویس شما"}</h3>
              </div>
            </div>
          </div>
          <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-mt-12 bh-tw-pt-6" style={{ borderTop: "1px solid rgba(255,255,255,0.1)" }}>
            <p className="bh-tw-text-xs bh-tw-max-w-md" style={{ color: "#B3B3B3" }}>
              با درخواست انتشار، شما با قوانین {brand} موافقت می‌کنید و تایید می‌کنید تمام جزئیات وارد شده صحیح است.
            </p>
            <button type="button" onClick={() => {
              void (async () => {
                setPublishing(true);
                setPublishError(null);
                try {
                  await publishBecomeListing({
                    offering: 'service',
                    title: data.serviceTitle || catObj?.label || 'سرویس جدید',
                    description: data.offerings.map((o) => o.title).join(' · '),
                    city: city || data.confirmedAddress?.city || '',
                    country: data.country,
                    address: data.street,
                    price_per_night: Number(data.offerings[0]?.price) || 0,
                    photos: data.photos,
                    category: category || undefined,
                    extra_notes: data.hours.join(' | '),
                  });
                  await clearDraft();
                  setPhase('published');
                } catch (e) {
                  setPublishError(e instanceof Error ? e.message : 'انتشار ناموفق بود');
                } finally {
                  setPublishing(false);
                }
              })();
            }} className="bh-tw-px-8 bh-tw-py-3 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm bh-tw-shrink-0" style={{ background: 'var(--color-primary)', color: "#fff" }}>
              درخواست انتشار
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* =============== PUBLISHED =============== */
  if (phase === "published") {
    return (
      <BhSuccess
        title="درخواست انتشار ثبت شد!"
        lead={<>سرویس «{data.serviceTitle}» شما منتشر شد.</>}
        primaryLabel="مشاهده آگهی‌ها"
        onPrimary={() => navigate('/host/listings')}
        secondaryLabel="بازگشت"
        onSecondary={() => navigate('/host/become')}
      />
    );
  }

  /* =============== WIZARD =============== */
  return (
    <div dir="rtl" className="bh bh-screen bh-tw-flex" style={{ background: "#fff", fontFamily: 'var(--font-body)', color: 'var(--color-text)' }}>
      
      <aside className="bh-sidebar-rail bh-tw-flex-col bh-tw-items-center bh-tw-justify-between bh-tw-w-20 bh-tw-py-6" style={{ background: 'var(--color-secondary)' }}>
        <div className="bh-tw-flex bh-tw-flex-col bh-tw-items-center bh-tw-gap-6">
          <div className="bh-tw-w-9 bh-tw-h-9 bh-tw-rounded-lg bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-font-extrabold bh-tw-mb-2" style={{ background: 'var(--color-primary)', color: "#fff" }}>S</div>
          {NAV_ICONS.map(({ phase: p, icon: Icon }) => (
            <div key={p} className="bh-tw-w-10 bh-tw-h-10 bh-tw-rounded-xl bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ background: screen.phase === p ? "rgba(255,255,255,0.15)" : "transparent", color: screen.phase >= p ? "#fff" : "rgba(255,255,255,0.35)" }}>
              <Icon size={14} />
            </div>
          ))}
        </div>
        <div />
      </aside>

      <div className="bh-tw-flex-1 bh-tw-flex bh-tw-flex-col">
        <header className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-5" style={{ borderBottom: `1px solid var(--color-border)` }}>
          <button type="button" onClick={goBack} className="bh-tw-w-9 bh-tw-h-9 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}>
            <IconChevronRight size={16} />
          </button>
          <BhStepMeta current={screen.phase} total={6} className="bh-xp__step-meta" />
          <button type="button" className="bh-tw-text-sm bh-tw-font-semibold bh-tw-px-4 bh-tw-py-2 bh-tw-rounded-full" style={{ border: `1px solid var(--color-border)` }} onClick={() => void handleSaveAndExit()} disabled={draftSaving}>ذخیره و خروج</button>
        </header>

        <main className="bh-tw-flex-1 bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-px-6 bh-tw-py-10 bh-tw-overflow-y-auto">
          <AnimatePresence mode="sync" initial={false}>
            <motion.div key={wIndex} initial={{ opacity: 0, x: direction * 36, scale: 0.985 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: direction * -28, scale: 0.99, position: 'absolute', width: '100%' }} transition={transition} className="bh-tw-w-full bh-tw-max-w-xl">

            {screen.id === "about-years" && (
              <div className="bh-tw-text-center">
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-8">چند سال است در زمینه‌ی {catObj?.label} فعالیت می‌کنید؟</h2>
                <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-gap-6">
                  <button type="button" onClick={() => set({ years: Math.max(0, data.years - 1) })} className="bh-tw-w-10 bh-tw-h-10 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconMinus size={16} /></button>
                  <span className="bh-tw-text-5xl bh-tw-font-extrabold bh-tw-w-16">{data.years}</span>
                  <button type="button" onClick={() => set({ years: data.years + 1 })} className="bh-tw-w-10 bh-tw-h-10 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconPlus size={16} /></button>
                </div>
              </div>
            )}

            {screen.id === "about-qualifications" && (
              <div className="bh-tw-text-center">
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2">مهارت‌های خود را نشان دهید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8" style={{ color: 'var(--color-text-secondary)' }}>به مهمان‌ها کمک کنید شما را بهتر بشناسند.</p>
                <div className="bh-tw-space-y-3 bh-tw-text-right">
                  <button type="button" className="bh-tw-w-full bh-tw-flex bh-tw-items-center bh-tw-gap-3 bh-tw-rounded-xl bh-tw-p-4" style={{ border: `1px solid var(--color-border)` }} onClick={() => set({ experience: data.experience || "افزوده شد" })}>
                    <span className="bh-tw-w-8 bh-tw-h-8 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconPlus size={14} /></span>
                    <span>
                      <p className="bh-tw-font-bold bh-tw-text-sm">سابقه کاری</p>
                      <p className="bh-tw-text-xs" style={{ color: 'var(--color-text-muted)' }}>{data.experience || "افزودن مهم‌ترین سابقه کاری"}</p>
                    </span>
                  </button>
                  <button type="button" className="bh-tw-w-full bh-tw-flex bh-tw-items-center bh-tw-gap-3 bh-tw-rounded-xl bh-tw-p-4" style={{ border: `1px solid var(--color-border)` }} onClick={() => set({ degree: data.degree || "افزوده شد" })}>
                    <span className="bh-tw-w-8 bh-tw-h-8 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconPlus size={14} /></span>
                    <span>
                      <p className="bh-tw-font-bold bh-tw-text-sm">مدرک تحصیلی</p>
                      <p className="bh-tw-text-xs" style={{ color: 'var(--color-text-muted)' }}>{data.degree || "افزودن مدرک یا آموزش"}</p>
                    </span>
                  </button>
                </div>
              </div>
            )}

            {screen.id === "about-address" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">بیشتر درباره‌ی خودتان به ما بگویید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>این اطلاعات برای رعایت مقررات مالی لازم است و به جلوگیری از کلاهبرداری کمک می‌کند.</p>
                <p className="bh-tw-font-bold bh-tw-mb-1">آدرس محل سکونت شما چیست؟</p>
                <p className="bh-tw-text-xs bh-tw-mb-4" style={{ color: 'var(--color-text-muted)' }}>مهمان‌ها این اطلاعات را نمی‌بینند.</p>
                <BhField label="کشور / منطقه" value={data.country} onChange={(v) => set({ country: v })} />
                <BhField label="آدرس خیابان" value={data.street} onChange={(v) => set({ street: v })} placeholder="مثلاً خیابان ولیعصر" />
                <BhField label="آدرس تکمیلی (اختیاری)" value={data.addressLine2} onChange={(v) => set({ addressLine2: v })} />
              </div>
            )}

            {screen.id === "location-choice" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">کجا سرویس خود را ارائه می‌دهید؟</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>یکی یا هر دو را انتخاب کنید.</p>
                <div className="bh-tw-space-y-3">
                  <BhBigChoice
                    label="به محل مهمان می‌روید"
                    sub="تعیین محدوده‌ی سرویس"
                    selected={data.locationMode.includes("travel")}
                    onClick={() => toggleLocationMode("travel")}
                  />
                  <BhBigChoice
                    label="مهمان‌ها نزد شما می‌آیند"
                    sub={data.confirmedAddress ? `محل ملاقات: ${data.confirmedAddress.city}` : "افزودن محل ملاقات"}
                    selected={data.locationMode.includes("meet")}
                    onClick={() => { toggleLocationMode("meet"); if (!data.locationMode.includes("meet")) setConfirmModal(true); }}
                  />
                </div>
              </div>
            )}

            {screen.id === "photos" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">عکس‌هایی که مهارت شما را نشان می‌دهد اضافه کنید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>حداقل ۱۵ عکس اضافه کنید.</p>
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
                <p className="bh-tw-text-xs bh-tw-mt-3 bh-tw-text-center" style={{ color: 'var(--color-text-muted)' }}>{data.photos.length} از ۱۵ عکس</p>
              </div>
            )}

            {screen.id === "offerings-intro" && (
              <div className="bh-tw-text-center">
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-3">پیشنهادهای خود را بسازید</h2>
                <p className="bh-tw-text-sm" style={{ color: 'var(--color-text-secondary)' }}>این‌ها چیزهایی هستند که مهمان‌ها رزرو می‌کنند. یک عکس، جزئیات و قیمت اضافه می‌کنید.</p>
              </div>
            )}

            {screen.id === "offerings-list" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">پیشنهادهای شما</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>حداقل یکی اضافه کنید. با یک گزینه‌ی مقرون‌به‌صرفه شروع کنید تا مهمان بیشتری جذب کنید.</p>
                <div className="bh-tw-space-y-3">
                  {data.offerings.map((o, i) => (
                    <div key={i} className="bh-tw-flex bh-tw-items-center bh-tw-gap-3 bh-tw-rounded-xl bh-tw-p-3" style={{ border: `1px solid var(--color-border)` }}>
                      <div className="bh-tw-w-12 bh-tw-h-12 bh-tw-rounded-lg bh-tw-overflow-hidden bh-tw-shrink-0" style={{ background: 'var(--color-primary-soft)' }}>
                        {o.photoIdx !== null && data.photos[o.photoIdx] && <img src={data.photos[o.photoIdx].url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt="" />}
                      </div>
                      <div className="bh-tw-flex-1">
                        <p className="bh-tw-text-sm bh-tw-font-bold">{o.title}</p>
                        <p className="bh-tw-text-xs" style={{ color: 'var(--color-text-muted)' }}>{o.price ? `${toman(o.price)} تومان` : "بدون قیمت"}</p>
                      </div>
                      <button type="button" onClick={() => removeOffering(i)} className="bh-tw-text-xs bh-tw-font-bold" style={{ color: 'var(--color-primary)' }}>حذف</button>
                    </div>
                  ))}
                  <button type="button" onClick={openAddOffering} className="bh-tw-w-full bh-tw-flex bh-tw-items-center bh-tw-gap-2 bh-tw-rounded-xl bh-tw-p-4 bh-tw-font-semibold bh-tw-text-sm" style={{ border: `1px solid var(--color-border)` }}>
                    <IconPlus size={16} /> {data.offerings.length === 0 ? "افزودن اولین پیشنهاد" : "افزودن پیشنهاد"}
                  </button>
                </div>
              </div>
            )}

            {screen.id === "business-hours" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">ساعات کاری خود را تعیین کنید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>این ساعات برای همه‌ی پیشنهادها اعمال می‌شود؛ بعداً می‌توانید برای هرکدام جداگانه تنظیم کنید.</p>
                <div className="bh-tw-space-y-3">
                  {data.hours.map((h, i) => (
                    <div key={i} className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-rounded-xl bh-tw-p-4" style={{ border: `1px solid var(--color-border)` }}>
                      <span className="bh-tw-font-bold bh-tw-text-sm">{h}</span>
                      <IconChevronLeft size={16} style={{ color: 'var(--color-text-muted)' }} />
                    </div>
                  ))}
                  <button type="button" onClick={() => set({ hours: [...data.hours, "پنجشنبه · ۱۰:۰۰ – ۱۴:۰۰"] })} className="bh-tw-w-full bh-tw-rounded-xl bh-tw-p-4 bh-tw-font-semibold bh-tw-text-sm bh-tw-text-center" style={{ background: "#F7F7F7" }}>
                    افزودن ساعت بیشتر
                  </button>
                </div>
              </div>
            )}

            {screen.id === "discounts" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-8 bh-tw-text-center">افزودن تخفیف</h2>
                <div className="bh-tw-space-y-3">
                  <BhToggleRow title="زمان محدود" desc="برای ترغیب اولین مهمان‌ها به رزرو، تا ۹۰ روز آینده یک تخفیف ارائه دهید." checked={data.discounts.limitedTime} onToggle={() => set({ discounts: { ...data.discounts, limitedTime: !data.discounts.limitedTime } })} />
                  <BhToggleRow title="رزرو زودهنگام" desc="به مهمان‌هایی که بیش از ۲ هفته زودتر رزرو می‌کنند قیمت پایین‌تری بدهید." checked={data.discounts.earlyBird} onToggle={() => set({ discounts: { ...data.discounts, earlyBird: !data.discounts.earlyBird } })} />
                  <p className="bh-tw-text-xs bh-tw-font-bold bh-tw-mt-6 bh-tw-mb-1">تخفیف گروه‌های بزرگ</p>
                  <p className="bh-tw-text-xs bh-tw-mb-2" style={{ color: 'var(--color-text-muted)' }}>با ارائه‌ی تخفیف، گروه‌های بزرگ‌تر را جذب کنید.</p>
                  <BhToggleRow title="افزودن تخفیف" checked={data.discounts.largeGroup} onToggle={() => set({ discounts: { ...data.discounts, largeGroup: !data.discounts.largeGroup } })} />
                </div>
              </div>
            )}

            {screen.id === "legal" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">بگویید چه چیزی ارائه می‌دهید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>این به ما کمک می‌کند بدانیم آیا نیاز به بررسی مجوز، بیمه، کیفیت و استانداردهاست یا نه.</p>
                <div className="bh-tw-space-y-6">
                  <div>
                    <p className="bh-tw-font-semibold bh-tw-text-sm bh-tw-mb-3">آیا مهمان‌ها را جابه‌جا خواهید کرد؟</p>
                    <div className="bh-tw-grid bh-tw-grid-cols-2 bh-tw-gap-3">
                      <BhBigChoice label="بله" selected={data.transporting === "yes"} onClick={() => set({ transporting: "yes" })} />
                      <BhBigChoice label="خیر" selected={data.transporting === "no"} onClick={() => set({ transporting: "no" })} />
                    </div>
                  </div>
                  {data.transporting && (
                    <div className="bh-tw-rounded-xl bh-tw-p-4 bh-tw-text-xs bh-tw-leading-6" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary-hover)' }}>
                      <p className="bh-tw-font-bold bh-tw-mb-2 bh-tw-text-sm">الزامات و قوانین</p>
                      با فعال‌کردن «موافقم»، شما تایید می‌کنید قوانین و استانداردهای {brand} را می‌پذیرید، مجوزها و بیمه‌ی لازم برای ارائه‌ی این سرویس را در اختیار دارید، و مطابق با قوانین محلی مرتبط با ارائه‌ی خدمات یا جابه‌جایی مهمان عمل خواهید کرد.
                      <label className="bh-tw-flex bh-tw-items-center bh-tw-gap-2 bh-tw-mt-3 bh-tw-cursor-pointer">
                        <input type="checkbox" checked={data.agreed} onChange={(e) => set({ agreed: e.target.checked })} />
                        <span className="bh-tw-font-semibold">موافقم</span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

            {screen.id === "service-title" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">یک عنوان برای سرویس بنویسید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>یکی را انتخاب کنید و مخصوص خودتان کنید، یا عنوان خودتان را بنویسید.</p>
                <div className="bh-tw-rounded-2xl bh-tw-overflow-hidden bh-tw-mb-6 bh-tw-mx-auto" style={{ maxWidth: 280, border: `1px solid var(--color-border)` }}>
                  <div className="bh-tw-h-40 bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ background: 'var(--color-primary-soft)' }}>
                    {data.photos[0] ? <img src={data.photos[0].url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt="" /> : <IconImage size={30} style={{ color: 'var(--color-primary)' }} />}
                  </div>
                  <p className="bh-tw-p-4 bh-tw-font-bold bh-tw-text-sm bh-tw-text-center">{data.serviceTitle || "عنوان سرویس شما اینجا"}</p>
                </div>
                <input
                  value={data.serviceTitle}
                  onChange={(e) => set({ serviceTitle: e.target.value.slice(0, 60) })}
                  placeholder="عنوان سرویس"
                  className="bh-tw-w-full bh-tw-rounded-xl bh-tw-px-4 bh-tw-py-3 bh-tw-text-sm bh-tw-outline-none bh-tw-mb-4"
                  style={{ border: `1px solid var(--color-border)` }}
                />
                <div className="bh-tw-grid bh-tw-gap-2">
                  {suggestions.map((s) => (
                    <button type="button" key={s} onClick={() => set({ serviceTitle: s })} className="bh-tw-text-right bh-tw-rounded-xl bh-tw-px-4 bh-tw-py-2_5 bh-tw-text-sm bh-tw-font-semibold" style={{ border: `1px solid var(--color-border)` }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

          </motion.div>


          </AnimatePresence>
        </main>

        {publishError ? <p className="bh-text-xs" style={{ color: 'var(--color-primary)', textAlign: 'center', padding: '0.5rem' }}>{publishError}</p> : null}
      <footer className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-4" style={{ borderTop: `1px solid var(--color-border)` }}>
          <span className="bh-tw-text-xs" style={{ color: 'var(--color-text-muted)' }}>راهنمایی بگیرید</span>
          <button type="button" onClick={goNext} disabled={!canNext()} className="bh-tw-flex bh-tw-items-center bh-tw-gap-1 bh-tw-text-sm bh-tw-font-bold bh-tw-px-6 bh-tw-py-2_5 bh-tw-rounded-full" style={{ background: canNext() ? 'var(--color-primary)' : 'var(--color-border)', color: canNext() ? "#fff" : 'var(--color-text-muted)' }}>
            {wIndex === WIZARD.length - 1 ? <><IconCheck size={16} />ادامه</> : <>بعدی<IconChevronLeft size={16} /></>}
          </button>
        </footer>
      </div>

      {/* Confirm location modal */}
      {confirmModal && (
        <div className="bh-modal-backdrop bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-p-6" style={{ background: "rgba(0,0,0,0.55)" }}>
          <div className="bh-tw-w-full bh-tw-max-w-lg bh-tw-rounded-3xl bh-tw-p-8" style={{ background: "#fff" }}>
            <h3 className="bh-tw-text-xl bh-tw-font-extrabold bh-tw-text-center bh-tw-mb-2">تایید موقعیت مکانی</h3>
            <p className="bh-tw-text-xs bh-tw-text-center bh-tw-mb-6" style={{ color: 'var(--color-text-muted)' }}>مطمئن شوید این آدرس درست است. پس از ثبت آگهی نمی‌توانید آن را تغییر دهید.</p>
            <BhField label="آدرس خیابان" value={confirmDraft.street} onChange={(v) => setConfirmDraft({ ...confirmDraft, street: v })} />
            <BhField label="کد پستی" value={confirmDraft.plz} onChange={(v) => setConfirmDraft({ ...confirmDraft, plz: v })} />
            <BhField label="شهر" value={confirmDraft.city} onChange={(v) => setConfirmDraft({ ...confirmDraft, city: v })} />
            <BhField label="نام مکان (اختیاری)" value={confirmDraft.name} onChange={(v) => setConfirmDraft({ ...confirmDraft, name: v })} />
            <button type="button"
              disabled={!confirmDraft.street || !confirmDraft.city}
              onClick={() => { set({ confirmedAddress: confirmDraft }); setConfirmModal(false); }}
              className="bh-tw-w-full bh-tw-py-3 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm bh-tw-mt-2"
              style={{ background: confirmDraft.street && confirmDraft.city ? 'var(--color-primary)' : 'var(--color-border)', color: confirmDraft.street && confirmDraft.city ? "#fff" : 'var(--color-text-muted)' }}
            >
              تایید
            </button>
          </div>
        </div>
      )}

      {/* Add-offering modal */}
      {offeringModal && (
        <div className="bh-modal-backdrop bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-p-6" style={{ background: "rgba(0,0,0,0.55)" }}>
          <div className="bh-tw-w-full bh-tw-max-w-lg bh-tw-rounded-3xl bh-tw-overflow-hidden" style={{ background: "#fff" }}>
            <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-4" style={{ borderBottom: `1px solid var(--color-border)` }}>
              <button type="button" onClick={() => offeringModal.sub > 0 ? setOfferingModal({ ...offeringModal, sub: offeringModal.sub - 1 }) : closeOfferingModal()}><IconChevronRight size={18} /></button>
              <span className="bh-tw-font-bold bh-tw-text-sm">{offeringModal.sub === 0 ? "افزودن عکس و عنوان" : "افزودن جزئیات"}</span>
              <button type="button" onClick={closeOfferingModal}><IconX size={18} /></button>
            </div>
            <div className="bh-tw-p-8 bh-tw-min-h-_300px_">
              {offeringModal.sub === 0 && (
                <div className="bh-tw-text-center">
                  <div
                    onClick={() => offeringPhotoRef.current?.click()}
                    className="bh-tw-w-24 bh-tw-h-24 bh-tw-rounded-2xl bh-tw-mx-auto bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-cursor-pointer bh-tw-relative bh-tw-overflow-hidden"
                    style={{ border: `1px solid var(--color-border)`, background: "#FAFAFA" }}
                  >
                    {offeringModal.draft.photoIdx !== null && data.photos[offeringModal.draft.photoIdx] ? (
                      <img src={data.photos[offeringModal.draft.photoIdx].url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt="" />
                    ) : (
                      <IconImage size={26} style={{ color: 'var(--color-text-muted)' }} />
                    )}
                    <span className="bh-tw-absolute bh-tw-bottom-1 bh-tw-left-1 bh-tw-w-6 bh-tw-h-6 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ background: 'var(--color-text)', color: "#fff" }}><IconPlus size={12} /></span>
                  </div>
                  {data.photos.length > 0 && (
                    <div className="bh-tw-grid bh-tw-grid-cols-5 bh-tw-gap-2 bh-tw-mt-4">
                      {data.photos.map((p, i) => (
                        <button type="button" key={i} onClick={() => setOfferingModal({ ...offeringModal, draft: { ...offeringModal.draft, photoIdx: i } })} className="bh-tw-rounded-lg bh-tw-overflow-hidden bh-tw-h-12" style={{ border: `2px solid ${offeringModal.draft.photoIdx === i ? 'var(--color-primary)' : "transparent"}` }}>
                          <img src={p.url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                  <input ref={offeringPhotoRef} type="file" accept="image/*" hidden onChange={(e) => void handleFiles(e)} />
                  <input
                    value={offeringModal.draft.title}
                    onChange={(e) => setOfferingModal({ ...offeringModal, draft: { ...offeringModal.draft, title: e.target.value.slice(0, 32) } })}
                    placeholder="مثلاً عکاسی اکسپرس"
                    className="bh-tw-w-full bh-tw-text-center bh-tw-text-lg bh-tw-font-bold bh-tw-outline-none bh-tw-mt-6 bh-tw-pb-2"
                    style={{ borderBottom: `1px solid var(--color-border)` }}
                  />
                  <p className="bh-tw-text-xs bh-tw-mt-2 bh-tw-text-center" style={{ color: 'var(--color-text-muted)' }}>{offeringModal.draft.title.length}/۳۲ موجود</p>
                </div>
              )}
              {offeringModal.sub === 1 && (
                <div className="bh-tw-space-y-3">
                  <div className="bh-tw-rounded-xl bh-tw-p-4" style={{ border: `1px solid var(--color-border)` }}>
                    <p className="bh-tw-font-bold bh-tw-text-sm bh-tw-mb-1">توضیحات</p>
                    <input value={offeringModal.draft.description} onChange={(e) => setOfferingModal({ ...offeringModal, draft: { ...offeringModal.draft, description: e.target.value } })} placeholder="افزودن توضیحات" className="bh-tw-w-full bh-tw-text-sm bh-tw-outline-none" style={{ color: 'var(--color-text-secondary)' }} />
                  </div>
                  <div className="bh-tw-rounded-xl bh-tw-p-4 bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-gap-3" style={{ border: `1px solid var(--color-border)` }}>
                    <div className="bh-tw-flex-1 bh-tw-min-w-0">
                      <p className="bh-tw-font-bold bh-tw-text-sm bh-tw-mb-2">قیمت</p>
                      <BhPriceInput
                        value={offeringModal.draft.price}
                        onChange={(v) => setOfferingModal({ ...offeringModal, draft: { ...offeringModal.draft, price: v } })}
                        size="sm"
                        embedded
                      />
                    </div>
                    <span className="bh-tw-text-xs bh-tw-font-semibold bh-tw-shrink-0" style={{ color: 'var(--color-text-muted)' }}>به ازای هر نفر</span>
                  </div>
                  <div className="bh-tw-rounded-xl bh-tw-p-4 bh-tw-flex bh-tw-items-center bh-tw-justify-between" style={{ border: `1px solid var(--color-border)` }}>
                    <p className="bh-tw-font-bold bh-tw-text-sm">تعداد مهمان</p>
                    <input value={offeringModal.draft.guestLimit} onChange={(e) => setOfferingModal({ ...offeringModal, draft: { ...offeringModal.draft, guestLimit: e.target.value } })} placeholder="تعیین محدودیت" className="bh-tw-text-sm bh-tw-outline-none bh-tw-text-left" style={{ color: 'var(--color-text-secondary)', width: 110 }} />
                  </div>
                  <div className="bh-tw-rounded-xl bh-tw-p-4 bh-tw-flex bh-tw-items-center bh-tw-justify-between" style={{ border: `1px solid var(--color-border)` }}>
                    <p className="bh-tw-font-bold bh-tw-text-sm">مدت زمان</p>
                    <input value={offeringModal.draft.duration} onChange={(e) => setOfferingModal({ ...offeringModal, draft: { ...offeringModal.draft, duration: e.target.value } })} placeholder="تعیین مدت زمان" className="bh-tw-text-sm bh-tw-outline-none bh-tw-text-left" style={{ color: 'var(--color-text-secondary)', width: 110 }} />
                  </div>
                </div>
              )}
            </div>
            <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-4" style={{ borderTop: `1px solid var(--color-border)` }}>
              {offeringModal.sub === 1 ? (
                <button type="button" onClick={closeOfferingModal} className="bh-tw-text-sm bh-tw-font-bold" style={{ color: 'var(--color-primary)' }}>حذف</button>
              ) : <span />}
              <button type="button"
                onClick={() => offeringModal.sub === 0 ? setOfferingModal({ ...offeringModal, sub: 1 }) : saveOffering()}
                disabled={offeringModal.sub === 0 && offeringModal.draft.title.trim().length < 2}
                className="bh-tw-px-6 bh-tw-py-2_5 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm"
                style={{ background: 'var(--color-primary)', color: "#fff" }}
              >
                {offeringModal.sub === 0 ? "بعدی" : "انجام شد"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
