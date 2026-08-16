import React, { useEffect, useRef, useState, type ComponentType } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  IconBook,
  IconBuilding,
  IconCheck,
  IconChefHat,
  IconChevronLeft,
  IconChevronRight,
  IconCity,
  IconClipboardList,
  IconCoins,
  IconDumbbell,
  IconHeartPulse,
  IconImage,
  IconLandmark,
  IconLogOut,
  IconMapPin,
  IconMinus,
  IconPalette,
  IconPaw,
  IconPlane,
  IconPlus,
  IconSearch,
  IconShoppingBag,
  IconSparkles,
  IconTrees,
  IconUpload,
  IconUser,
  IconUtensils,
  IconWaves,
  IconWine,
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

type ExperienceSnapshot = {
  phase: 'category' | 'subcategory' | 'wizard' | 'publish' | 'published';
  category: string;
  subcategory: string;
  wIndex: number;
  data: {
    country: string;
    street: string;
    addressLine2: string;
    meetAddress: string;
    pinConfirmed: boolean;
    photos: HostPhoto[];
    activities: { title: string; duration: number; photoIdx: number | null }[];
    maxGuests: number;
    pricePerGuest: string;
    privateGroupMin: string;
    included: string[];
    discounts: { limitedTime: boolean; earlyBird: boolean; largeGroup: boolean };
    vehicleTransport: '' | 'yes' | 'no';
    thirdPartyTransport: '' | 'yes' | 'no';
    agreed: boolean;
  };
};


/* ---------------------------------------------------------
   {brand} — Become a Host · Experience
   A precise structural replica of Airbnb's Experience-hosting
   wizard (categories → subcategory → 7-step setup → publish),
   rebuilt with {brand}' own turquoise/saffron visual identity.
--------------------------------------------------------- */

const CATEGORIES: { key: string; label: string; icon: IconComp }[] = [
  { key: "art", label: "هنر و طراحی", icon: IconPalette },
  { key: "fitness", label: "تناسب‌اندام و سلامتی", icon: IconDumbbell },
  { key: "food", label: "غذا و نوشیدنی", icon: IconUtensils },
  { key: "history", label: "تاریخ و فرهنگ", icon: IconLandmark },
  { key: "nature", label: "طبیعت و فضای باز", icon: IconTrees },
];

const SUBCATEGORIES = {
  art: [
    { label: "تور معماری", icon: IconBuilding },
    { label: "کارگاه هنری", icon: IconPalette },
    { label: "تور گالری", icon: IconImage },
    { label: "تجربه خرید و مد", icon: IconShoppingBag },
  ],
  fitness: [
    { label: "تجربه سلامتی", icon: IconHeartPulse },
    { label: "تجربه زیبایی", icon: IconSparkles },
    { label: "تمرین ورزشی", icon: IconDumbbell },
  ],
  food: [
    { label: "تجربه غذاخوری", icon: IconUtensils },
    { label: "کلاس آشپزی", icon: IconChefHat },
    { label: "تور غذا", icon: IconMapPin },
    { label: "چشیدن مزه‌ها", icon: IconWine },
  ],
  history: [
    { label: "تور فرهنگی", icon: IconLandmark },
    { label: "تور بناهای تاریخی", icon: IconCity },
    { label: "تور موزه", icon: IconBook },
  ],
  nature: [
    { label: "تجربه فضای باز", icon: IconTrees },
    { label: "تجربه پرواز", icon: IconPlane },
    { label: "ورزش آبی", icon: IconWaves },
    { label: "حیات‌وحش", icon: IconPaw },
  ],
};

const NAV_ICONS: { phase: number; icon: IconComp; label?: string }[] = [
  { phase: 1, icon: IconUser, label: "درباره شما" },
  { phase: 2, icon: IconMapPin, label: "موقعیت مکانی" },
  { phase: 3, icon: IconImage, label: "عکس‌ها" },
  { phase: 4, icon: IconBook, label: "برنامه زمانی" },
  { phase: 5, icon: IconCoins, label: "قیمت‌گذاری" },
  { phase: 6, icon: IconClipboardList, label: "جزئیات" },
];

const INCLUDED_ITEMS = [
  "بلیط ورودی", "یک وعده غذای کامل", "میان‌وعده", "نوشیدنی ویژه",
  "رفت و برگشت", "هزینه حمل‌ونقل عمومی", "پارکینگ", "اجاره تجهیزات", "یادگاری خاص",
];

const WIZARD = [
  { phase: 1, id: "about" },
  { phase: 2, id: "location-search" },
  { phase: 2, id: "location-pin" },
  { phase: 3, id: "photos" },
  { phase: 4, id: "itinerary" },
  { phase: 5, id: "guest-count" },
  { phase: 5, id: "price-per-guest" },
  { phase: 5, id: "private-group-min" },
  { phase: 5, id: "review-pricing" },
  { phase: 5, id: "whats-included" },
  { phase: 5, id: "discounts" },
  { phase: 6, id: "legal" },
];

function toman(n: string | number) {
  return Number(n || 0).toLocaleString("fa-IR");
}

export function BecomeExperienceHost() {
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

  const [phase, setPhase] = useState<'category' | 'subcategory' | 'wizard' | 'publish' | 'published'>('category');
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [wIndex, setWIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activityPhotoRef = useRef<HTMLInputElement>(null);

  const [data, setData] = useState({
    country: "ایران",
    street: "",
    addressLine2: "",
    meetAddress: "",
    pinConfirmed: false,
    photos: [] as HostPhoto[],
    activities: [] as { title: string; duration: number; photoIdx: number | null }[],
    maxGuests: 1,
    pricePerGuest: "",
    privateGroupMin: "",
    included: [] as string[],
    discounts: { limitedTime: false, earlyBird: false, largeGroup: false },
    vehicleTransport: '' as '' | 'yes' | 'no',
    thirdPartyTransport: '' as '' | 'yes' | 'no',
    agreed: false,
  });

  const [itineraryModal, setItineraryModal] = useState<null | { sub: number; draft: { title: string; duration: number; photoIdx: number | null } }>(null);

  const set = (patch: Record<string, unknown>) => setData((d) => ({ ...d, ...patch }));
  const screen = WIZARD[wIndex];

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
  } = useBecomeDraftGate<ExperienceSnapshot>({
    kind: 'experience',
    isMeaningful: () =>
      phase !== 'category' || Boolean(category) || Boolean(subcategory) || data.photos.length > 0 || data.street.trim().length > 0,
    buildSnapshot: () => ({ phase, category, subcategory, wIndex, data }),
    applySnapshot: (snap) => {
      setPhase(snap.phase === 'published' ? 'wizard' : snap.phase);
      setCategory(snap.category || '');
      setSubcategory(snap.subcategory || '');
      setWIndex(typeof snap.wIndex === 'number' ? snap.wIndex : 0);
      if (snap.data) setData((d) => ({ ...d, ...snap.data }));
    },
    getDisplay: () => ({
      title: subcategory
        ? `${subcategory} با یک میزبان محلی`
        : CATEGORIES.find((c) => c.key === category)?.label || 'پیش‌نویس تجربه',
      subtitle: phase === 'wizard' ? `مرحله ${Math.min(wIndex + 1, WIZARD.length)} از ${WIZARD.length}` : undefined,
      photo: data.photos[0]?.url ?? null,
    }),
  });

  const handleSaveAndExit = async () => {
    await saveDraft();
    navigate('/');
  };

  // Publish / fullscreen steps must never inherit a stuck body scroll lock
  useEffect(() => {
    if (phase === 'publish' || phase === 'published' || phase === 'wizard') {
      document.body.classList.remove('become-host-chooser-lock');
      document.body.style.removeProperty('overflow');
      document.documentElement.style.removeProperty('overflow');
    }
  }, [phase]);

  const catIcon = CATEGORIES.find((c) => c.key === category)?.icon || IconTrees;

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
        kind="experience"
        draftTitle={draftMeta?.displayTitle || 'پیش‌نویس تجربه'}
        draftSubtitle={draftMeta?.displaySubtitle}
        draftPhoto={draftMeta?.displayPhoto}
        onFinish={finishResume}
        onStartNew={startNew}
      />
    );
  }

  /* ---------- photo upload ---------- */
  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/')).slice(0, 8 - data.photos.length);
    const mapped: HostPhoto[] = [];
    for (const f of files) {
      try { mapped.push(await uploadHostPhoto(f)); } catch { /* skip failed */ }
    }
    if (mapped.length) set({ photos: [...data.photos, ...mapped].slice(0, 8) });
    e.target.value = '';
  };
  const removePhoto = (idx: number) => set({ photos: data.photos.filter((_, i) => i !== idx) });

  /* ---------- itinerary modal ---------- */
  const openAddActivity = () => setItineraryModal({ sub: 0, draft: { title: "", duration: 60, photoIdx: null } });
  const closeModal = () => setItineraryModal(null);
  const saveActivity = () => {
    if (!itineraryModal) return;
    set({ activities: [...data.activities, itineraryModal.draft] });
    closeModal();
  };
  const removeActivity = (i: number) => set({ activities: data.activities.filter((_, idx) => idx !== i) });

  /* ---------- validation per screen ---------- */
  const canNext = () => {
    switch (screen?.id) {
      case "about": return data.street.trim().length > 0;
      case "location-search": return data.meetAddress.trim().length > 0;
      case "photos": return data.photos.length >= 5;
      case "itinerary": return data.activities.length >= 1;
      case "price-per-guest": return Number(data.pricePerGuest) > 0;
      case "private-group-min": return Number(data.privateGroupMin) >= Number(data.pricePerGuest || 0) && Number(data.privateGroupMin) > 0;
      case "legal": return data.vehicleTransport && data.thirdPartyTransport && data.agreed;
      default: return true;
    }
  };

  const goNext = () => {
    if (wIndex === WIZARD.length - 1) { setPhase("publish"); return; }
    setDirection(1); setWIndex((i) => Math.min(WIZARD.length - 1, i + 1));
  };
  const goBack = () => {
    if (wIndex === 0) { setPhase("subcategory"); return; }
    setDirection(-1); setWIndex((i) => Math.max(0, i - 1));
  };

  /* =========================== CATEGORY =========================== */
  if (phase === "category") {
    return (
      <div dir="rtl" className="bh bh-screen bh-tw-flex bh-tw-flex-col bh-tw-items-center bh-tw-px-6 bh-tw-py-16" style={{ background: 'var(--color-bg)', fontFamily: 'var(--font-body)', color: 'var(--color-text)' }}>
                <div className="bh-tw-w-full bh-tw-max-w-4xl">
          <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-mb-16">
            <BhBrandMark name={brand} />
            <button type="button" className="bh-btn bh-btn--ghost" onClick={() => navigate('/host/become')}>بازگشت</button>
          </div>
          <h1 className="bh-tw-text-3xl bh-tw-font-extrabold bh-tw-text-center bh-tw-mb-14">چه تجربه‌ای می‌خواهید به مهمان‌ها ارائه دهید؟</h1>
          <div className="bh-tile-grid bh-tile-grid--dense">
            {CATEGORIES.map(({ key, label, icon: Icon }) => (
              <button type="button"
                key={key}
                onClick={() => { setCategory(key); setPhase("subcategory"); }}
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

  /* =========================== SUBCATEGORY =========================== */
  if (phase === "subcategory") {
    const CatIcon = catIcon;
    return (
      <div dir="rtl" className="bh bh-tw-px-6 bh-tw-py-10" style={{ background: 'var(--color-bg)', fontFamily: 'var(--font-body)', color: 'var(--color-text)' }}>
                <div className="bh-tw-max-w-4xl bh-tw-mx-auto">
          <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-mb-14">
            <button type="button" onClick={() => setPhase("category")} className="bh-tw-text-sm bh-tw-font-semibold bh-tw-px-4 bh-tw-py-2 bh-tw-rounded-full" style={{ border: `1px solid var(--color-border)` }}>بازگشت</button>
          </div>
          <div className="bh-sub">
            <div>
              <h1 className="bh-tw-text-3xl bh-tw-font-extrabold bh-tw-mb-6 bh-tw-leading-snug">تجربه‌ی شما را چطور توصیف می‌کنید؟</h1>
              <div className="bh-sub__choices">
                {(SUBCATEGORIES[category as keyof typeof SUBCATEGORIES] || []).map(({ label }) => (
                  <BhBigChoice
                    key={label}
                    label={label}
                    selected={subcategory === label}
                    onClick={() => setSubcategory(label)}
                  />
                ))}
              </div>
            </div>
            <div className="bh-sub__panel">
              <div className="bh-sub__panel-icon" aria-hidden>
                <CatIcon size={32} />
              </div>
              <p className="bh-sub__panel-label">{CATEGORIES.find((c) => c.key === category)?.label}</p>
            </div>
          </div>
          <div className="bh-sub__actions">
            <button type="button"
              disabled={!subcategory}
              onClick={() => { setWIndex(0); setPhase("wizard"); }}
              className="bh-tw-px-8 bh-tw-py-3 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm"
              style={{ background: subcategory ? 'var(--color-primary)' : 'var(--color-border)', color: subcategory ? "#fff" : 'var(--color-text-muted)' }}
            >
              بعدی
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* =========================== PUBLISH REVIEW =========================== */
  if (phase === "publish") {
    const sections = [
      { label: "درباره شما", value: data.street || "—" },
      { label: "موقعیت مکانی", value: data.meetAddress || "—" },
      { label: "عکس‌ها", value: `${data.photos.length} عکس` },
      { label: "برنامه زمانی", value: `${data.activities.length} فعالیت` },
      { label: "قیمت‌گذاری", value: data.pricePerGuest ? `${toman(data.pricePerGuest)} تومان / نفر` : "—" },
      { label: "جزئیات", value: data.agreed ? "تکمیل شده" : "—" },
    ];
    return (
      <div dir="rtl" className="bh bh-publish">
        <div className="bh-publish__inner">
          <div className="bh-publish__top">
            <BhBrandMark name={brand} />
            <button type="button" className="bh-btn bh-btn--ghost" onClick={() => void handleSaveAndExit()} disabled={draftSaving}>ذخیره و خروج</button>
          </div>
          <h1 className="bh-publish__title">آگهی خود را منتشر کنید</h1>
          <p className="bh-publish__lead">
            اگر آگهی شما شرایط لازم را داشته باشد به شما اطلاع می‌دهیم؛ انتشار آن حدود یک هفته طول می‌کشد.
          </p>
          <div className="bh-publish__grid">
            <div>
              {sections.map((s) => (
                <div key={s.label} className="bh-publish__row">
                  <span className="bh-tw-font-semibold bh-tw-text-sm">{s.label}</span>
                  <span className="bh-publish__row-value">{s.value}</span>
                </div>
              ))}
            </div>
            <div className="bh-publish__card">
              <div className="bh-publish__media">
                {data.photos[0] ? (
                  <img src={data.photos[0].url} alt="پیش‌نمایش" />
                ) : (
                  <IconImage size={40} style={{ color: "rgba(255,255,255,0.5)" }} />
                )}
              </div>
              <div className="bh-publish__card-body">
                <p className="bh-publish__cat">{subcategory}</p>
                <h3 className="bh-publish__card-title">{subcategory ? `${subcategory} با یک میزبان محلی` : "عنوان تجربه شما"}</h3>
              </div>
            </div>
          </div>
          {publishError ? <p className="bh-error" style={{ marginTop: '1.5rem' }}>{publishError}</p> : null}
          <div className="bh-publish__foot">
            <p className="bh-publish__legal">
              با درخواست انتشار، شما با قوانین {brand} موافقت می‌کنید و تایید می‌کنید تمام جزئیات وارد شده صحیح است.
            </p>
            <button type="button"
              onClick={() => {
                void (async () => {
                  setPublishing(true);
                  setPublishError(null);
                  try {
                    await publishBecomeListing({
                      offering: 'experience',
                      title: subcategory ? `${subcategory} با یک میزبان محلی` : 'تجربه جدید',
                      description: data.activities.map((a) => a.title).join(' · '),
                      city: data.meetAddress,
                      country: data.country,
                      address: data.street,
                      max_guests: data.maxGuests,
                      price_per_night: Number(data.pricePerGuest) || 0,
                      photos: data.photos,
                      category: category || undefined,
                      subcategory: subcategory || undefined,
                      extra_notes: data.included.join(','),
                    });
                    await clearDraft();
                    setPhase('published');
                  } catch (e) {
                    setPublishError(e instanceof Error ? e.message : 'انتشار ناموفق بود');
                  } finally {
                    setPublishing(false);
                  }
                })();
              }}
              className="bh-btn bh-btn--primary"
              disabled={publishing}
            >
              {publishing ? 'در حال ارسال…' : 'درخواست انتشار'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* =========================== PUBLISHED =========================== */
  if (phase === "published") {
    return (
      <BhSuccess
        title="درخواست انتشار ثبت شد!"
        lead={<>تجربه‌ی «{subcategory}» شما منتشر شد.</>}
        primaryLabel="مشاهده آگهی‌ها"
        onPrimary={() => navigate('/host/listings')}
        secondaryLabel="بازگشت"
        onSecondary={() => navigate('/host/become')}
      />
    );
  }

  /* =========================== MAIN WIZARD =========================== */
  return (
    <div dir="rtl" className="bh bh-screen bh-tw-flex" style={{ background: 'var(--color-bg)', fontFamily: 'var(--font-body)', color: 'var(--color-text)' }}>
      
      {/* Sidebar */}
      <aside className="bh-sidebar-rail bh-tw-flex-col bh-tw-items-center bh-tw-justify-between bh-tw-w-20 bh-tw-py-6" style={{ background: 'var(--color-primary-hover)' }}>
        <div className="bh-tw-flex bh-tw-flex-col bh-tw-items-center bh-tw-gap-6">
          <div className="bh-tw-w-9 bh-tw-h-9 bh-tw-rounded-lg bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-font-extrabold bh-tw-mb-2" style={{ background: 'var(--color-primary)', color: "#FFFFFF" }}>S</div>
          {NAV_ICONS.map(({ phase: p, icon: Icon }) => (
            <div
              key={p}
              className="bh-tw-w-10 bh-tw-h-10 bh-tw-rounded-xl bh-tw-flex bh-tw-items-center bh-tw-justify-center"
              style={{
                background: screen.phase === p ? "rgba(255,255,255,0.15)" : "transparent",
                color: screen.phase >= p ? "#fff" : "rgba(255,255,255,0.35)",
              }}
            >
              <Icon size={14} />
            </div>
          ))}
        </div>
        <IconLogOut size={18} color="rgba(255,255,255,0.5)" />
      </aside>

      <div className="bh-tw-flex-1 bh-tw-flex bh-tw-flex-col">
        {/* Header */}
        <header className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-5" style={{ borderBottom: `1px solid var(--color-border)` }}>
          <button type="button" onClick={goBack} className="bh-tw-w-9 bh-tw-h-9 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}>
            <IconChevronRight size={16} />
          </button>
          <BhStepMeta current={screen.phase} total={6} className="bh-xp__step-meta" />
          <button type="button" className="bh-tw-text-sm bh-tw-font-semibold bh-tw-px-4 bh-tw-py-2 bh-tw-rounded-full" style={{ border: `1px solid var(--color-border)` }} onClick={() => void handleSaveAndExit()} disabled={draftSaving}>ذخیره و خروج</button>
        </header>

        {/* Body */}
        <main className="bh-tw-flex-1 bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-px-6 bh-tw-py-10 bh-tw-overflow-y-auto">
          <AnimatePresence mode="sync" initial={false}>
            <motion.div key={wIndex} initial={{ opacity: 0, x: direction * 36, scale: 0.985 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: direction * -28, scale: 0.99, position: 'absolute', width: '100%' }} transition={transition} className="bh-tw-w-full bh-tw-max-w-xl">

            {screen.id === "about" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2">بیشتر درباره‌ی خودتان به ما بگویید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8" style={{ color: 'var(--color-text-secondary)' }}>این اطلاعات برای رعایت مقررات مالی لازم است و به جلوگیری از کلاهبرداری کمک می‌کند.</p>
                <p className="bh-tw-font-bold bh-tw-mb-1">آدرس محل سکونت شما چیست؟</p>
                <p className="bh-tw-text-xs bh-tw-mb-4" style={{ color: 'var(--color-text-muted)' }}>مهمان‌ها این اطلاعات را نمی‌بینند.</p>
                <BhField label="کشور / منطقه" value={data.country} onChange={(v) => set({ country: v })} />
                <BhField label="آدرس خیابان" value={data.street} onChange={(v) => set({ street: v })} placeholder="مثلاً خیابان ولیعصر" />
                <BhField label="آدرس تکمیلی (اختیاری)" value={data.addressLine2} onChange={(v) => set({ addressLine2: v })} />
              </div>
            )}

            {screen.id === "location-search" && (
              <div className="bh-tw-text-center">
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2">مهمان‌ها کجا باید شما را ملاقات کنند؟</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8" style={{ color: 'var(--color-text-secondary)' }}>مهمان‌ها این آدرس را در آگهی شما می‌بینند.</p>
                <div className="bh-tw-flex bh-tw-items-center bh-tw-rounded-2xl bh-tw-px-4 bh-tw-py-3 bh-tw-max-w-md bh-tw-mx-auto" style={{ border: `1px solid var(--color-border)`, background: 'var(--color-surface)' }}>
                  <IconSearch size={16} style={{ color: 'var(--color-text-muted)' }} />
                  <input
                    value={data.meetAddress}
                    onChange={(e) => set({ meetAddress: e.target.value })}
                    placeholder="آدرس را وارد کنید"
                    className="bh-tw-flex-1 bh-tw-outline-none bh-tw-bg-transparent bh-tw-px-3 bh-tw-text-sm"
                  />
                </div>
              </div>
            )}

            {screen.id === "location-pin" && (
              <div className="bh-tw-text-center">
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-6">آیا پین در جای درستی قرار دارد؟</h2>
                <div className="bh-tw-relative bh-tw-rounded-2xl bh-tw-h-72 bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-overflow-hidden" style={{ background: 'var(--color-primary-soft)' }}>
                  <svg width="100%" height="100%" className="bh-tw-absolute" opacity="0.5">
                    <defs>
                      <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
                        <path d="M28 0H0V28" fill="none" stroke={'var(--color-primary)'} strokeWidth="0.7" opacity="0.3" />
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#grid)" />
                  </svg>
                  <IconMapPin size={38} style={{ color: 'var(--color-primary)' }} fill={'var(--color-primary)'} />
                  <span className="bh-tw-absolute bh-tw-bottom-4 bh-tw-text-xs bh-tw-font-semibold bh-tw-px-3 bh-tw-rounded-full" style={{ background: 'var(--color-surface)', color: 'var(--color-text-secondary)' }}>
                    نقشه را بکشید تا موقعیت پین را تغییر دهید
                  </span>
                </div>
              </div>
            )}

            {screen.id === "photos" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">عکس‌های خاص از تجربه‌ی خود اضافه کنید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>حداقل ۵ عکس اضافه کنید.</p>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="bh-tw-rounded-2xl bh-tw-flex bh-tw-flex-col bh-tw-items-center bh-tw-justify-center bh-tw-py-12 bh-tw-cursor-pointer"
                  style={{ border: `2px dashed var(--color-border)`, background: 'var(--color-surface)' }}
                >
                  <IconUpload size={26} style={{ color: 'var(--color-primary)' }} />
                  <p className="bh-tw-mt-3 bh-tw-text-sm bh-tw-font-semibold">افزودن عکس</p>
                  <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => void handleFiles(e)} />
                </div>
                {data.photos.length > 0 && (
                  <div className="bh-tw-grid bh-tw-grid-cols-4 bh-tw-gap-3 bh-tw-mt-5">
                    {data.photos.map((p, i) => (
                      <div key={i} className="bh-tw-relative bh-tw-rounded-xl bh-tw-overflow-hidden bh-tw-h-20" style={{ border: `1px solid var(--color-border)` }}>
                        <img src={p.url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt={p.name} />
                        <button type="button" onClick={() => removePhoto(i)} className="bh-tw-absolute bh-tw-top-1 bh-tw-left-1 bh-tw-w-5 bh-tw-h-5 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}>
                          <IconX size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="bh-tw-text-xs bh-tw-mt-3 bh-tw-text-center" style={{ color: 'var(--color-text-muted)' }}>{data.photos.length} از ۵ عکس</p>
              </div>
            )}

            {screen.id === "itinerary" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">یک برنامه‌ی زمانی بسازید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>تا ۱۰ فعالیت اضافه کنید تا مهمان‌ها بدانند چه انتظاری داشته باشند.</p>
                <div className="bh-tw-space-y-3">
                  {data.activities.map((a, i) => (
                    <div key={i} className="bh-tw-flex bh-tw-items-center bh-tw-gap-3 bh-tw-rounded-xl bh-tw-p-3" style={{ border: `1px solid var(--color-border)`, background: 'var(--color-surface)' }}>
                      <div className="bh-tw-w-12 bh-tw-h-12 bh-tw-rounded-lg bh-tw-overflow-hidden bh-tw-shrink-0" style={{ background: 'var(--color-primary-soft)' }}>
                        {a.photoIdx !== null && data.photos[a.photoIdx] && (
                          <img src={data.photos[a.photoIdx].url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt="" />
                        )}
                      </div>
                      <div className="bh-tw-flex-1">
                        <p className="bh-tw-text-xs bh-tw-font-semibold" style={{ color: 'var(--color-text-muted)' }}>{a.duration} دقیقه</p>
                        <p className="bh-tw-text-sm bh-tw-font-bold bh-tw-line-clamp-1">{a.title}</p>
                      </div>
                      <button type="button" onClick={() => removeActivity(i)} className="bh-tw-text-xs bh-tw-font-bold" style={{ color: 'var(--color-primary)' }}>حذف</button>
                    </div>
                  ))}
                  <button type="button"
                    onClick={openAddActivity}
                    className="bh-tw-w-full bh-tw-flex bh-tw-items-center bh-tw-gap-2 bh-tw-rounded-xl bh-tw-p-4 bh-tw-font-semibold bh-tw-text-sm"
                    style={{ border: `1px solid var(--color-border)`, background: 'var(--color-surface)', color: 'var(--color-text)' }}
                  >
                    <IconPlus size={16} /> افزودن فعالیت
                  </button>
                </div>
              </div>
            )}

            {screen.id === "guest-count" && (
              <div className="bh-tw-text-center">
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-8">حداکثر تعداد مهمان را مشخص کنید</h2>
                <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-gap-6">
                  <button type="button" onClick={() => set({ maxGuests: Math.max(1, data.maxGuests - 1) })} className="bh-tw-w-10 bh-tw-h-10 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconMinus size={16} /></button>
                  <span className="bh-tw-text-5xl bh-tw-font-extrabold bh-tw-w-16">{data.maxGuests}</span>
                  <button type="button" onClick={() => set({ maxGuests: data.maxGuests + 1 })} className="bh-tw-w-10 bh-tw-h-10 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconPlus size={16} /></button>
                </div>
              </div>
            )}

            {screen.id === "price-per-guest" && (
              <div className="bh-tw-text-center">
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-8">قیمت به ازای هر مهمان</h2>
                <BhPriceInput
                  value={data.pricePerGuest}
                  onChange={(v) => set({ pricePerGuest: v })}
                  size="md"
                />
                <p className="bh-tw-text-xs bh-tw-mt-4 bh-tw-underline" style={{ color: 'var(--color-primary)' }}>بیشتر درباره‌ی قیمت‌گذاری بدانید</p>
              </div>
            )}

            {screen.id === "private-group-min" && (
              <div className="bh-tw-text-center">
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2">حداقل رزرو گروه خصوصی</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8" style={{ color: 'var(--color-text-secondary)' }}>رزروها از این قیمت شروع می‌شوند.</p>
                <BhPriceInput
                  value={data.privateGroupMin}
                  onChange={(v) => set({ privateGroupMin: v })}
                  size="md"
                  invalid={Number(data.privateGroupMin) > 0 && Number(data.privateGroupMin) < Number(data.pricePerGuest || 0)}
                />
                {Number(data.privateGroupMin) > 0 && Number(data.privateGroupMin) < Number(data.pricePerGuest || 0) && (
                  <p className="bh-tw-text-xs bh-tw-mt-3" style={{ color: "#C0392B" }}>
                    قیمتی برابر یا بالاتر از {toman(data.pricePerGuest)} تومان تعیین کنید
                  </p>
                )}
              </div>
            )}

            {screen.id === "review-pricing" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-8 bh-tw-text-center">قیمت‌گذاری خود را بازبینی کنید</h2>
                <div className="bh-tw-space-y-3">
                  <div className="bh-tw-rounded-xl bh-tw-p-4 bh-tw-flex bh-tw-items-center bh-tw-justify-between" style={{ border: `1px solid var(--color-border)`, background: 'var(--color-surface)' }}>
                    <span className="bh-tw-font-semibold bh-tw-text-sm">قیمت به ازای هر مهمان</span>
                    <span className="bh-tw-font-bold">{toman(data.pricePerGuest)} تومان</span>
                  </div>
                  <div className="bh-tw-rounded-xl bh-tw-p-4" style={{ border: `1px solid var(--color-border)`, background: 'var(--color-surface)' }}>
                    <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-mb-2">
                      <span className="bh-tw-font-semibold bh-tw-text-sm">حداقل رزرو گروه خصوصی</span>
                      <span className="bh-tw-font-bold">{toman(data.privateGroupMin)} تومان</span>
                    </div>
                    <p className="bh-tw-text-xs" style={{ color: 'var(--color-text-muted)' }}>
                      مهمان‌ها {toman(data.pricePerGuest)} تومان برای هر نفر، با حداقل رزرو {toman(data.privateGroupMin)} تومان پرداخت می‌کنند.
                    </p>
                  </div>
                  <div className="bh-tw-rounded-xl bh-tw-p-4 bh-tw-text-sm" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary-hover)' }}>
                    کارمزد {brand} (۲۰٪ + مالیات) از قیمت پایه کسر می‌شود و باقی‌مانده به شما پرداخت خواهد شد.
                  </div>
                </div>
              </div>
            )}

            {screen.id === "whats-included" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">بگویید چه چیزهایی شامل می‌شود</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>دقیقاً به مهمان‌ها بگویید چه مواردی در قیمت لحاظ شده است.</p>
                <div className="bh-tw-grid bh-tw-grid-cols-2 bh-tw-gap-3">
                  {INCLUDED_ITEMS.map((item) => {
                    const selected = data.included.includes(item);
                    return (
                      <button type="button"
                        key={item}
                        onClick={() => set({ included: selected ? data.included.filter((x) => x !== item) : [...data.included, item] })}
                        className="bh-tw-rounded-xl bh-tw-px-4 bh-tw-py-3 bh-tw-text-sm bh-tw-font-semibold bh-tw-text-right"
                        style={{ border: `1.5px solid ${selected ? 'var(--color-primary)' : 'var(--color-border)'}`, background: selected ? 'var(--color-primary-soft)' : 'var(--color-surface)' }}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                <p className="bh-tw-text-xs bh-tw-mt-4 bh-tw-text-center" style={{ color: 'var(--color-text-muted)' }}>بعداً می‌توانید موارد بیشتری اضافه کنید</p>
              </div>
            )}

            {screen.id === "discounts" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-8 bh-tw-text-center">افزودن تخفیف</h2>
                <div className="bh-tw-space-y-3">
                  <BhToggleRow
                    title="زمان محدود"
                    desc="برای ترغیب اولین مهمان‌ها به رزرو، تا ۹۰ روز آینده یک تخفیف ارائه دهید."
                    checked={data.discounts.limitedTime}
                    onToggle={() => set({ discounts: { ...data.discounts, limitedTime: !data.discounts.limitedTime } })}
                  />
                  <BhToggleRow
                    title="رزرو زودهنگام"
                    desc="به مهمان‌هایی که بیش از ۲ هفته زودتر رزرو می‌کنند قیمت پایین‌تری بدهید."
                    checked={data.discounts.earlyBird}
                    onToggle={() => set({ discounts: { ...data.discounts, earlyBird: !data.discounts.earlyBird } })}
                  />
                  <p className="bh-tw-text-xs bh-tw-font-bold bh-tw-mt-6 bh-tw-mb-1">تخفیف گروه‌های بزرگ</p>
                  <p className="bh-tw-text-xs bh-tw-mb-2" style={{ color: 'var(--color-text-muted)' }}>با ارائه‌ی تخفیف، گروه‌های بزرگ‌تر را جذب کنید.</p>
                  <BhToggleRow
                    title="افزودن تخفیف"
                    checked={data.discounts.largeGroup}
                    onToggle={() => set({ discounts: { ...data.discounts, largeGroup: !data.discounts.largeGroup } })}
                  />
                </div>
              </div>
            )}

            {screen.id === "legal" && (
              <div>
                <h2 className="bh-tw-text-2xl bh-tw-font-extrabold bh-tw-mb-2 bh-tw-text-center">بگویید چه امکاناتی ارائه می‌دهید</h2>
                <p className="bh-tw-text-sm bh-tw-mb-8 bh-tw-text-center" style={{ color: 'var(--color-text-secondary)' }}>این به ما کمک می‌کند بدانیم آیا نیاز به بررسی مجوز، بیمه، کیفیت و استانداردهاست یا نه.</p>
                <div className="bh-tw-space-y-6">
                  <div>
                    <p className="bh-tw-font-semibold bh-tw-text-sm bh-tw-mb-3">آیا شما یا هم‌میزبان‌هایتان وسیله‌نقلیه‌ای برای جابه‌جایی مهمان‌ها می‌رانید یا در اختیارشان می‌گذارید؟</p>
                    <div className="bh-tw-grid bh-tw-grid-cols-2 bh-tw-gap-3">
                      <BhBigChoice label="بله" selected={data.vehicleTransport === "yes"} onClick={() => set({ vehicleTransport: "yes" })} />
                      <BhBigChoice label="خیر" selected={data.vehicleTransport === "no"} onClick={() => set({ vehicleTransport: "no" })} />
                    </div>
                  </div>
                  <div>
                    <p className="bh-tw-font-semibold bh-tw-text-sm bh-tw-mb-3">آیا از یک ارائه‌دهنده‌ی حمل‌ونقل مجاز شخص ثالث استفاده می‌کنید؟</p>
                    <div className="bh-tw-grid bh-tw-grid-cols-2 bh-tw-gap-3">
                      <BhBigChoice label="بله" selected={data.thirdPartyTransport === "yes"} onClick={() => set({ thirdPartyTransport: "yes" })} />
                      <BhBigChoice label="خیر" selected={data.thirdPartyTransport === "no"} onClick={() => set({ thirdPartyTransport: "no" })} />
                    </div>
                  </div>
                  {data.vehicleTransport && data.thirdPartyTransport && (
                    <div className="bh-tw-rounded-xl bh-tw-p-4 bh-tw-text-xs bh-tw-leading-6" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary-hover)' }}>
                      <p className="bh-tw-font-bold bh-tw-mb-2 bh-tw-text-sm">الزامات و قوانین</p>
                      با فعال‌کردن «موافقم»، شما تایید می‌کنید قوانین و استانداردهای {brand} را می‌پذیرید، مجوزها و بیمه‌ی لازم برای برگزاری این تجربه را در اختیار دارید، و مطابق با قوانین محلی مرتبط با پذیرایی، حمل‌ونقل مهمان یا فعالیت در اماکن عمومی عمل خواهید کرد.
                      <label className="bh-tw-flex bh-tw-items-center bh-tw-gap-2 bh-tw-mt-3 bh-tw-cursor-pointer">
                        <input type="checkbox" checked={data.agreed} onChange={(e) => set({ agreed: e.target.checked })} />
                        <span className="bh-tw-font-semibold">موافقم</span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

          </motion.div>


          </AnimatePresence>
        </main>

        {/* Footer */}
        {publishError ? <p className="bh-text-xs" style={{ color: 'var(--color-primary)', textAlign: 'center', padding: '0.5rem' }}>{publishError}</p> : null}
      <footer className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-4" style={{ borderTop: `1px solid var(--color-border)` }}>
          <span className="bh-tw-text-xs" style={{ color: 'var(--color-text-muted)' }}>راهنمایی بگیرید</span>
          <button type="button"
            onClick={goNext}
            disabled={!canNext()}
            className="bh-tw-flex bh-tw-items-center bh-tw-gap-1 bh-tw-text-sm bh-tw-font-bold bh-tw-px-6 bh-tw-py-2_5 bh-tw-rounded-full"
            style={{ background: canNext() ? 'var(--color-primary)' : 'var(--color-border)', color: canNext() ? "#fff" : 'var(--color-text-muted)' }}
          >
            {wIndex === WIZARD.length - 1 ? <><IconCheck size={16} />موافقم و ادامه</> : <>بعدی<IconChevronLeft size={16} /></>}
          </button>
        </footer>
      </div>

      {/* Add-activity modal */}
      {itineraryModal && (
        <div className="bh-modal-backdrop bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-p-6" style={{ background: "rgba(0,0,0,0.55)" }}>
          <div className="bh-tw-w-full bh-tw-max-w-lg bh-tw-rounded-3xl bh-tw-overflow-hidden" style={{ background: 'var(--color-surface)' }}>
            <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-4" style={{ borderBottom: `1px solid var(--color-border)` }}>
              <button type="button" onClick={() => itineraryModal.sub > 0 ? setItineraryModal({ ...itineraryModal, sub: itineraryModal.sub - 1 }) : closeModal()}>
                <IconChevronRight size={18} />
              </button>
              <span className="bh-tw-font-bold bh-tw-text-sm">افزودن فعالیت</span>
              <button type="button" onClick={closeModal}><IconX size={18} /></button>
            </div>
            <div className="bh-tw-p-8 bh-tw-min-h-_280px_ bh-tw-flex bh-tw-flex-col bh-tw-justify-center">
              {itineraryModal.sub === 0 && (
                <div>
                  <h3 className="bh-tw-text-xl bh-tw-font-extrabold bh-tw-mb-6 bh-tw-text-center">توضیح دهید مهمان‌ها چه کاری انجام خواهند داد</h3>
                  <textarea
                    value={itineraryModal.draft.title}
                    onChange={(e) => setItineraryModal({ ...itineraryModal, draft: { ...itineraryModal.draft, title: e.target.value.slice(0, 200) } })}
                    rows={4}
                    placeholder='مثلاً: "روند ساخت قالی دستباف را یاد بگیرید."'
                    className="bh-tw-w-full bh-tw-rounded-xl bh-tw-p-4 bh-tw-text-sm bh-tw-outline-none"
                    style={{ border: `1px solid var(--color-border)` }}
                  />
                  <p className="bh-tw-text-xs bh-tw-mt-2 bh-tw-text-center" style={{ color: 'var(--color-text-muted)' }}>
                    {Math.min(itineraryModal.draft.title.length, 30)}/۳۰ کاراکتر لازم
                  </p>
                </div>
              )}
              {itineraryModal.sub === 1 && (
                <div className="bh-tw-text-center">
                  <h3 className="bh-tw-text-xl bh-tw-font-extrabold bh-tw-mb-8">مدت زمان را تعیین کنید</h3>
                  <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-center bh-tw-gap-6">
                    <button type="button" onClick={() => setItineraryModal({ ...itineraryModal, draft: { ...itineraryModal.draft, duration: Math.max(5, itineraryModal.draft.duration - 5) } })} className="bh-tw-w-10 bh-tw-h-10 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconMinus size={16} /></button>
                    <span className="bh-tw-text-5xl bh-tw-font-extrabold bh-tw-w-20">{itineraryModal.draft.duration}</span>
                    <button type="button" onClick={() => setItineraryModal({ ...itineraryModal, draft: { ...itineraryModal.draft, duration: itineraryModal.draft.duration + 5 } })} className="bh-tw-w-10 bh-tw-h-10 bh-tw-rounded-full bh-tw-flex bh-tw-items-center bh-tw-justify-center" style={{ border: `1px solid var(--color-border)` }}><IconPlus size={16} /></button>
                  </div>
                  <p className="bh-tw-text-xs bh-tw-mt-3" style={{ color: 'var(--color-text-muted)' }}>دقیقه</p>
                </div>
              )}
              {itineraryModal.sub === 2 && (
                <div>
                  <h3 className="bh-tw-text-xl bh-tw-font-extrabold bh-tw-mb-6 bh-tw-text-center">یک عکس انتخاب کنید</h3>
                  {data.photos.length === 0 ? (
                    <p className="bh-tw-text-sm bh-tw-text-center" style={{ color: 'var(--color-text-muted)' }}>ابتدا در مرحله‌ی عکس‌ها، عکس اضافه کنید.</p>
                  ) : (
                    <div className="bh-tw-grid bh-tw-grid-cols-3 bh-tw-gap-3">
                      {data.photos.map((p, i) => (
                        <button type="button"
                          key={i}
                          onClick={() => setItineraryModal({ ...itineraryModal, draft: { ...itineraryModal.draft, photoIdx: i } })}
                          className="bh-tw-rounded-xl bh-tw-overflow-hidden bh-tw-h-24"
                          style={{ border: `2px solid ${itineraryModal.draft.photoIdx === i ? 'var(--color-primary)' : "transparent"}` }}
                        >
                          <img src={p.url} className="bh-tw-w-full bh-tw-h-full bh-tw-object-cover" alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="bh-tw-flex bh-tw-items-center bh-tw-justify-between bh-tw-px-6 bh-tw-py-4" style={{ borderTop: `1px solid var(--color-border)` }}>
              <div className="bh-tw-flex bh-tw-gap-1_5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="bh-tw-h-1 bh-tw-rounded-full" style={{ width: 40, background: i <= itineraryModal.sub ? 'var(--color-primary)' : 'var(--color-border)' }} />
                ))}
              </div>
              <button type="button"
                onClick={() => itineraryModal.sub < 2 ? setItineraryModal({ ...itineraryModal, sub: itineraryModal.sub + 1 }) : saveActivity()}
                disabled={itineraryModal.sub === 0 && itineraryModal.draft.title.trim().length < 3}
                className="bh-tw-px-6 bh-tw-py-2_5 bh-tw-rounded-full bh-tw-font-bold bh-tw-text-sm"
                style={{ background: 'var(--color-primary)', color: "#fff" }}
              >
                {itineraryModal.sub < 2 ? "بعدی" : "افزودن"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

