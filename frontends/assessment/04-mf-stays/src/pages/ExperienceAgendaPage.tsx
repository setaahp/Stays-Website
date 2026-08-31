import { useSaveAndExit, WizardFooterBar, WizardUploadAuthNotice } from '../components/becomeHost';
import { uploadHostPhoto } from '../becomeHost/uploadMedia';
import { resolveMediaUrl } from '../lib/mediaUrl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Ticket,
  User,
  X,
} from 'lucide-react';

type ExperienceCategoryId =
  | 'city-tour'
  | 'food-cooking'
  | 'art-culture'
  | 'nature-outdoor'
  | 'workshop'
  | 'music'
  | 'sports'
  | 'photography'
  | 'history-architecture'
  | 'nightlife';

type ModalStep = 1 | 2 | 3 | 4;

type PhotoItem = { id: string; url: string; file?: File; persistedUrl?: string };

function isPersistedPhotoUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith('/api/');
}

type Activity = {
  id: string;
  title?: string;
  description?: string;
  durationMinutes?: number;
  photoUrl?: string;
};

type ActivityDraft = {
  id: string;
  title: string;
  description: string;
  durationMinutes?: number;
  durationTouched: boolean;
  photoUrl?: string;
};

const MAX_ACTIVITIES = 10;
const TITLE_MAX = 35;
const DESC_MAX = 300;
const DESC_MIN = 30;

const ORDINALS = [
  'اولین',
  'دومین',
  'سومین',
  'چهارمین',
  'پنجمین',
  'ششمین',
  'هفتمین',
  'هشتمین',
  'نهمین',
  'دهمین',
];

const TITLE_PLACEHOLDERS: Record<string, string> = {
  'water-sport': 'دیدار و آشنایی',
  'cultural-tour': 'شروع تور در میدان',
  'landmark-tour': 'بازدید از بنای تاریخی',
  'museum-tour': 'ورود به موزه',
  'walking-tour': 'ملاقات در نقطه شروع',
  dining: 'پذیرایی و خوش‌آمد',
  'cooking-class': 'آشنایی با مواد اولیه',
  'food-tour': 'اولین ایستگاه غذا',
  tasting: 'چشیدن پیش‌غذا',
  'architecture-tour': 'تور محله تاریخی',
  'art-workshop': 'آشنایی با ابزار',
  'gallery-tour': 'ورود به گالری',
  'shopping-fashion': 'ملاقات در بازار',
  outdoor: 'جمع شدن در طبیعت',
  flying: 'جلسه توجیهی',
  wildlife: 'ملاقات با راهنما',
  'craft-workshop': 'آشنایی با صنعت',
  'writing-workshop': 'تمرین گرم‌کردن',
  'tech-workshop': 'معرفی پروژه',
  'business-workshop': 'معرفی شرکت‌کنندگان',
  'live-concert': 'ورود به سالن',
  'music-workshop': 'آشنایی با ساز',
  'music-club-tour': 'شروع تور شبانه',
  'instrument-lesson': 'انتخاب ساز',
  wellness: 'آرام‌سازی و تنفس',
  beauty: 'مشاوره اولیه',
  workout: 'گرم کردن',
  'team-sport': 'تقسیم تیم‌ها',
  'portrait-session': 'آشنایی با سوژه',
  'historical-tour': 'ورود به بافت تاریخی',
  'bar-tour': 'اولین بار',
  'nightclub': 'ورود به کلاب',
  'live-event': 'ورود به سالن',
  'night-street-tour': 'ملاقات در نقطه شروع',
};

const CATEGORY_PLACEHOLDERS: Record<ExperienceCategoryId, string> = {
  'city-tour': 'شروع تور در میدان',
  'food-cooking': 'پذیرایی و خوش‌آمد',
  'art-culture': 'آشنایی با هنر',
  'nature-outdoor': 'جمع شدن در طبیعت',
  workshop: 'آشنایی با کارگاه',
  music: 'ورود به سالن',
  sports: 'گرم کردن',
  photography: 'نقطه شروع عکاسی',
  'history-architecture': 'بازدید از بنا',
  nightlife: 'ملاقات در نقطه شروع',
};

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: false },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'itinerary', icon: BookOpen, active: true },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: false },
  { id: 'pricing', icon: Ticket, active: false },
] as const;

function isExperienceCategoryId(value: string): value is ExperienceCategoryId {
  return value in CATEGORY_PLACEHOLDERS;
}

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('exp_host_name') || sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'م';
}

function getTitlePlaceholder(): string {
  try {
    const subRaw = sessionStorage.getItem('exp_subcategory');
    if (subRaw) {
      const sub = JSON.parse(subRaw) as { id?: string };
      if (sub.id && TITLE_PLACEHOLDERS[sub.id]) return TITLE_PLACEHOLDERS[sub.id];
    }
  } catch {
    /* ignore */
  }
  try {
    const raw = sessionStorage.getItem('exp_category');
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: string };
      if (parsed.id && isExperienceCategoryId(parsed.id)) {
        return CATEGORY_PLACEHOLDERS[parsed.id];
      }
    }
  } catch {
    /* ignore */
  }
  return 'دیدار و آشنایی';
}

function getOrdinalLabel(index: number): string {
  return ORDINALS[Math.min(index, ORDINALS.length - 1)] ?? ORDINALS[0];
}

function loadActivities(): Activity[] {
  try {
    const raw = sessionStorage.getItem('exp_agenda');
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { activities?: Activity[] };
    return Array.isArray(parsed.activities) ? parsed.activities : [];
  } catch {
    return [];
  }
}

function isActivityComplete(activity: Activity): boolean {
  return Boolean(
    activity.title?.trim() &&
      activity.description &&
      activity.description.trim().length >= DESC_MIN &&
      typeof activity.durationMinutes === 'number' &&
      activity.durationMinutes >= 5 &&
      activity.photoUrl?.trim(),
  );
}

function getFirstIncompleteStep(activity: Activity): ModalStep {
  if (!activity.title?.trim()) return 1;
  if (!activity.description?.trim() || activity.description.trim().length < DESC_MIN) return 2;
  if (typeof activity.durationMinutes !== 'number' || activity.durationMinutes < 5) return 3;
  if (!activity.photoUrl?.trim()) return 4;
  return 1;
}

function draftHasAnyData(draft: ActivityDraft): boolean {
  return Boolean(
    draft.title.trim() ||
      draft.description.trim() ||
      draft.durationTouched ||
      draft.photoUrl?.trim(),
  );
}

function draftToActivity(draft: ActivityDraft): Activity {
  const next: Activity = { id: draft.id };
  if (draft.title.trim()) next.title = draft.title.trim();
  if (draft.description.trim()) next.description = draft.description.trim();
  if (draft.durationTouched && typeof draft.durationMinutes === 'number') {
    next.durationMinutes = draft.durationMinutes;
  }
  if (draft.photoUrl?.trim()) next.photoUrl = draft.photoUrl;
  return next;
}

function ActivityModal({
  activityIndex,
  initial,
  initialStep = 1,
  onClose,
  onSave,
  onDismiss,
}: {
  activityIndex: number;
  initial?: Activity;
  initialStep?: ModalStep;
  onClose: () => void;
  onSave: (activity: Activity) => void;
  onDismiss: (draft: ActivityDraft | null) => void;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<PhotoItem[]>([]);

  const activityId = initial?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const titlePlaceholder = useMemo(() => getTitlePlaceholder(), []);
  const [step, setStep] = useState<ModalStep>(initialStep);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [duration, setDuration] = useState(initial?.durationMinutes ?? 60);
  const [durationTouched, setDurationTouched] = useState(typeof initial?.durationMinutes === 'number');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  photosRef.current = photos;

  useEffect(() => {
    if (initial?.photoUrl) {
      setPhotos([{ id: initial.id, url: initial.photoUrl, persistedUrl: initial.photoUrl }]);
      setSelectedPhotoId(initial.id);
    }
  }, [initial]);

  useEffect(() => {
    if (step >= 3) setDurationTouched(true);
  }, [step]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') handleDismiss();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      photosRef.current.forEach(p => {
        if (p.url.startsWith('blob:')) URL.revokeObjectURL(p.url);
      });
    };
  }, []);

  const titleRemaining = TITLE_MAX - title.length;
  const descRemaining = DESC_MIN - description.trim().length;

  const canProceedStep = useMemo(() => {
    if (step === 1) return title.trim().length > 0;
    if (step === 2) return description.trim().length >= DESC_MIN;
    if (step === 3) return duration >= 5;
    return Boolean(selectedPhotoId);
  }, [step, title, description, duration, selectedPhotoId]);

  const addFiles = useCallback((files: FileList | null) => {
    if (!files?.length) return;
    const next: PhotoItem[] = [];
    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) return;
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        url: URL.createObjectURL(file),
        file,
      });
    });
    if (next.length) {
      setPhotos(prev => {
        const merged = [...prev, ...next];
        if (!selectedPhotoId) setSelectedPhotoId(next[0].id);
        return merged;
      });
    }
  }, [selectedPhotoId]);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    addFiles(e.dataTransfer.files);
  }

  function buildDraft(): ActivityDraft {
    const selected = photos.find(p => p.id === selectedPhotoId);
    return {
      id: activityId,
      title,
      description,
      durationMinutes: duration,
      durationTouched,
      photoUrl: selected?.url ?? initial?.photoUrl,
    };
  }

  function handleDismiss() {
    const draft = buildDraft();
    onDismiss(draftHasAnyData(draft) || initial ? draft : null);
    onClose();
  }

  async function handleModalNext() {
    if (!canProceedStep || uploading) return;
    if (step < 4) {
      setStep((step + 1) as ModalStep);
      return;
    }
    const selected = photos.find(p => p.id === selectedPhotoId);
    if (!selected) return;
    let photoUrl = selected.persistedUrl || initial?.photoUrl || '';
    if (selected.file && selected.file.size > 0) {
      setUploading(true);
      setUploadError(null);
      try {
        const uploaded = await uploadHostPhoto(selected.file);
        photoUrl = uploaded.url;
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : 'آپلود تصویر ممکن نشد.');
        setUploading(false);
        return;
      }
      setUploading(false);
    } else if (isPersistedPhotoUrl(selected.url)) {
      photoUrl = selected.url;
    } else if (!photoUrl || selected.url.startsWith('blob:') || selected.url.startsWith('data:')) {
      setUploadError('آپلود تصویر ممکن نشد. لطفاً وارد حساب شوید و دوباره عکس را انتخاب کنید.');
      return;
    }
    onSave({
      id: activityId,
      title: title.trim(),
      description: description.trim(),
      durationMinutes: duration,
      photoUrl,
    });
    onClose();
  }

  function handleModalBack() {
    if (step === 1) return;
    setStep((step - 1) as ModalStep);
  }

  const decorativeLetter = title.trim().charAt(0) || 'ف';

  return (
    <div
      ref={overlayRef}
      className="exp-ag-modal-overlay"
      role="presentation"
      onClick={e => {
        if (e.target === overlayRef.current) handleDismiss();
      }}
    >
      <div className="exp-ag-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <header className="exp-ag-modal-header">
          <button type="button" className="exp-ag-modal-close" onClick={handleDismiss} aria-label="بستن">
            <X size={20} color="#717171" strokeWidth={2} />
          </button>
          {step > 1 ? (
            <button type="button" className="exp-ag-modal-back" onClick={handleModalBack} aria-label="بازگشت">
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
          ) : (
            <span className="exp-ag-modal-header-spacer" />
          )}
        </header>

        <div className="exp-ag-modal-progress" aria-hidden>
          {[1, 2, 3, 4].map(n => (
            <span key={n} className={`exp-ag-modal-progress-seg${n <= step ? ' exp-ag-modal-progress-seg--filled' : ''}`} />
          ))}
        </div>

        <div className="exp-ag-modal-body">
          {step === 1 ? (
            <>
              <h2 className="exp-ag-modal-heading">
                عنوان {getOrdinalLabel(activityIndex)} فعالیت خود را بنویسید
              </h2>
              <input
                type="text"
                value={title}
                maxLength={TITLE_MAX}
                onChange={e => setTitle(e.target.value)}
                placeholder={titlePlaceholder}
                className="exp-ag-title-input"
                aria-label="عنوان فعالیت"
                autoFocus
              />
              <p className="exp-ag-char-counter">
                {toPersianDigits(titleRemaining)}/{toPersianDigits(TITLE_MAX)} کاراکتر باقی‌مانده
              </p>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <h2 className="exp-ag-modal-heading">توضیح دهید مهمانان چه کاری انجام خواهند داد</h2>
              <div className="exp-ag-decorative-letter" aria-hidden>
                {decorativeLetter}
              </div>
              <textarea
                value={description}
                maxLength={DESC_MAX}
                onChange={e => setDescription(e.target.value)}
                placeholder="جزئیاتی درباره فعالیت اضافه کنید. مثلاً: «قبل از شروع، یک قهوه یا چای در محل میل کنید.»"
                className="exp-ag-desc-input"
                aria-label="توضیحات فعالیت"
                rows={5}
                autoFocus
              />
              <p className="exp-ag-char-counter">
                {descRemaining > 0
                  ? `${toPersianDigits(descRemaining)}/${toPersianDigits(DESC_MIN)} کاراکتر مورد نیاز`
                  : `${toPersianDigits(DESC_MAX - description.length)}/${toPersianDigits(DESC_MAX)} کاراکتر باقی‌مانده`}
              </p>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <h2 className="exp-ag-modal-heading">مدت‌زمان را تعیین کنید</h2>
              <div className="exp-ag-duration-stepper">
                <button
                  type="button"
                  className="exp-ag-stepper-btn"
                  onClick={() => {
                    setDurationTouched(true);
                    setDuration(prev => Math.max(5, prev - 5));
                  }}
                  aria-label="کاهش"
                >
                  <Minus size={18} color="#222222" strokeWidth={2} />
                </button>
                <span className="exp-ag-duration-value">{toPersianDigits(duration)}</span>
                <button
                  type="button"
                  className="exp-ag-stepper-btn"
                  onClick={() => {
                    setDurationTouched(true);
                    setDuration(prev => Math.min(480, prev + 5));
                  }}
                  aria-label="افزایش"
                >
                  <Plus size={18} color="#222222" strokeWidth={2} />
                </button>
              </div>
              <p className="exp-ag-duration-label">دقیقه</p>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <h2 className="exp-ag-modal-heading">یک عکس انتخاب کنید</h2>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={e => {
                  addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              {photos.length === 0 ? (
                <button
                  type="button"
                  className={`exp-ag-upload-box${dragOver ? ' exp-ag-upload-box--drag' : ''}`}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={e => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                >
                  <ImageIcon size={36} color="#717171" strokeWidth={1.5} />
                  <span>افزودن عکس</span>
                </button>
              ) : (
                <div className="exp-ag-photo-scroll" onDragOver={e => e.preventDefault()} onDrop={handleDrop}>
                  {photos.map(photo => {
                    const selected = photo.id === selectedPhotoId;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        className={`exp-ag-photo-thumb${selected ? ' exp-ag-photo-thumb--selected' : ''}`}
                        onClick={() => setSelectedPhotoId(photo.id)}
                        aria-pressed={selected}
                      >
                        <img src={resolveMediaUrl(photo.url) ?? photo.url} alt="" />
                        {selected ? (
                          <span className="exp-ag-photo-check">
                            <Check size={14} color="#FFFFFF" strokeWidth={3} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="exp-ag-photo-add"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="افزودن عکس"
                  >
                    <Plus size={24} color="#717171" strokeWidth={2} />
                  </button>
                </div>
              )}
            </>
          ) : null}
        </div>

        <footer className="exp-ag-modal-footer">
          {step === 1 ? (
            <button type="button" className="exp-ag-modal-tips">
              نکات بیشتر
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            disabled={!canProceedStep || uploading}
            onClick={handleModalNext}
            className={`exp-ag-modal-next${canProceedStep && !uploading ? ' exp-ag-modal-next--active' : ''}`}
          >
            {uploading ? 'در حال آپلود…' : 'بعدی'}
          </button>
          {uploadError ? <p className="exp-ag-upload-error">{uploadError}</p> : null}
        </footer>
      </div>
    </div>
  );
}

function ActivitySummaryModal({
  activity,
  onClose,
  onEdit,
  onDelete,
}: {
  activity: Activity;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      className="exp-ag-summary-overlay"
      role="presentation"
      onClick={e => {
        if (e.target === overlayRef.current) onClose();
      }}
    >
      <div className="exp-ag-summary" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <button type="button" className="exp-ag-summary-close" onClick={onClose} aria-label="بستن">
          <X size={20} color="#717171" strokeWidth={2} />
        </button>

        <h2 className="exp-ag-summary-title">برنامه سفر</h2>

        <div className="exp-ag-summary-preview">
          {activity.photoUrl ? (
            <img src={resolveMediaUrl(activity.photoUrl) ?? activity.photoUrl} alt="" className="exp-ag-summary-photo" />
          ) : (
            <span className="exp-ag-summary-icon">
              <BookOpen size={40} color="#717171" strokeWidth={1.5} />
            </span>
          )}
        </div>

        <div className="exp-ag-summary-details">
          {activity.title?.trim() ? (
            <strong className="exp-ag-summary-activity-title">{activity.title}</strong>
          ) : null}
          {activity.description?.trim() ? (
            <p className="exp-ag-summary-desc">{activity.description}</p>
          ) : null}
          {typeof activity.durationMinutes === 'number' ? (
            <p className="exp-ag-summary-duration">{toPersianDigits(activity.durationMinutes)} دقیقه</p>
          ) : null}
          {!activity.title?.trim() &&
          !activity.description?.trim() &&
          typeof activity.durationMinutes !== 'number' ? (
            <p className="exp-ag-summary-empty">این فعالیت هنوز تکمیل نشده است.</p>
          ) : null}
        </div>

        <button type="button" className="exp-ag-summary-edit" onClick={onEdit}>
          ویرایش
        </button>
        <button type="button" className="exp-ag-summary-delete" onClick={onDelete}>
          حذف
        </button>
      </div>
    </div>
  );
}

export function ExperienceAgendaPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'agenda' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [activities, setActivities] = useState<Activity[]>(() => loadActivities());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [modalInitialStep, setModalInitialStep] = useState<ModalStep>(1);
  const [summaryActivity, setSummaryActivity] = useState<Activity | null>(null);
  const [reorderMode, setReorderMode] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const allComplete = activities.length > 0 && activities.every(isActivityComplete);
  const canProceed = allComplete;
  const canAddMore = activities.length < MAX_ACTIVITIES;
  const showReorder = activities.length >= 2;

  function persist(next: Activity[]) {
    setActivities(next);
    sessionStorage.setItem('exp_agenda', JSON.stringify({ activities: next }));
  }

  function openAddModal() {
    if (!canAddMore) return;
    setEditingActivity(null);
    setModalInitialStep(1);
    setModalOpen(true);
  }

  function openEditModal(activity: Activity, step: ModalStep = getFirstIncompleteStep(activity)) {
    setEditingActivity(activity);
    setModalInitialStep(step);
    setModalOpen(true);
    setSummaryActivity(null);
  }

  function upsertActivity(activity: Activity) {
    const exists = activities.some(a => a.id === activity.id);
    if (exists) {
      persist(activities.map(a => (a.id === activity.id ? activity : a)));
    } else {
      persist([...activities, activity]);
    }
  }

  function handleSaveActivity(activity: Activity) {
    upsertActivity(activity);
    setEditingActivity(null);
  }

  function handleDismissDraft(draft: ActivityDraft | null) {
    if (!draft) return;
    if (!draftHasAnyData(draft) && !editingActivity) return;
    upsertActivity(draftToActivity(draft));
    setEditingActivity(null);
  }

  function handleDelete(idToDelete: string) {
    persist(activities.filter(a => a.id !== idToDelete));
    setSummaryActivity(null);
  }

  function handleReorder(from: number, to: number) {
    if (from === to) return;
    const next = [...activities];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    persist(next);
  }

  function handleNext() {
    if (!canProceed) return;
    navigate(`/experiences/become-a-host/${id}/group-size`);
  }

  const modalActivityIndex = editingActivity
    ? activities.findIndex(a => a.id === editingActivity.id)
    : activities.length;

  return (
    <div dir="rtl" className="exp-ag-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-ag-sidebar" aria-label="مراحل">
        <a href="/" className="exp-ag-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-ag-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-ag-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-ag-step${step.active ? ' exp-ag-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-ag-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-ag-main">
        <header className="exp-ag-topbar">
          <div className="exp-ag-topbar-right">
            <button
              type="button"
              className="exp-ag-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/location-step2`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-ag-step-meta">
              <span className="exp-ag-step-title">برنامه سفر</span>
              <span className="exp-ag-step-count">مرحله ۴ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-ag-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-ag-content">
          <WizardUploadAuthNotice />
          <h1 className="exp-ag-heading">یک برنامه سفر ایجاد کنید</h1>
          <p className="exp-ag-subtitle">
            تا ۱۰ فعالیت برای تجربه خود اضافه کنید
            <br />
            تا مهمانان بدانند چه انتظاری داشته باشند.
          </p>

          {activities.length > 0 ? (
            <div className={`exp-ag-timeline${reorderMode ? ' exp-ag-timeline--reorder' : ''}`}>
              <div className="exp-ag-timeline-line" aria-hidden />
              {activities.map((activity, index) => {
                const complete = isActivityComplete(activity);
                return (
                  <button
                    key={activity.id}
                    type="button"
                    className={`exp-ag-card${!complete ? ' exp-ag-card--incomplete' : ''}${dragIndex === index ? ' exp-ag-card--dragging' : ''}`}
                    draggable={reorderMode}
                    onDragStart={e => {
                      if (!reorderMode) {
                        e.preventDefault();
                        return;
                      }
                      setDragIndex(index);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    onDragOver={e => reorderMode && e.preventDefault()}
                    onDrop={e => {
                      e.preventDefault();
                      if (dragIndex !== null) handleReorder(dragIndex, index);
                      setDragIndex(null);
                    }}
                    onClick={() => {
                      if (!reorderMode) setSummaryActivity(activity);
                    }}
                  >
                    {activity.photoUrl ? (
                      <img src={resolveMediaUrl(activity.photoUrl) ?? activity.photoUrl} alt="" className="exp-ag-card-thumb" />
                    ) : (
                      <span className="exp-ag-card-thumb exp-ag-card-thumb--placeholder">
                        <BookOpen size={22} color="#717171" strokeWidth={1.5} />
                      </span>
                    )}
                    <div className="exp-ag-card-body">
                      {activity.title?.trim() ? (
                        <strong className="exp-ag-card-title">{activity.title}</strong>
                      ) : (
                        <strong className="exp-ag-card-title exp-ag-card-title--muted">فعالیت ناقص</strong>
                      )}
                      {typeof activity.durationMinutes === 'number' ? (
                        <span className="exp-ag-card-duration">
                          {toPersianDigits(activity.durationMinutes)} دقیقه
                        </span>
                      ) : activity.description?.trim() ? (
                        <span className="exp-ag-card-duration exp-ag-card-duration--snippet">
                          {activity.description.slice(0, 40)}
                          {activity.description.length > 40 ? '…' : ''}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          {canAddMore ? (
            <button type="button" className="exp-ag-add-row" onClick={openAddModal}>
              <span className="exp-ag-add-icon">
                <Plus size={22} color="#222222" strokeWidth={2} />
              </span>
              <span className="exp-ag-add-text">افزودن فعالیت</span>
            </button>
          ) : null}
        </main>

        <WizardFooterBar
          left={
            showReorder ? (
              <button
                type="button"
                className={`exp-ag-reorder${reorderMode ? ' exp-ag-reorder--active' : ''}`}
                onClick={() => setReorderMode(prev => !prev)}
              >
                {reorderMode ? 'تمام' : 'بازچینی'}
              </button>
            ) : undefined
          }
          onNext={handleNext}
          nextDisabled={!canProceed}
        />
      </div>

      {modalOpen ? (
        <ActivityModal
          activityIndex={Math.max(0, modalActivityIndex)}
          initial={editingActivity ?? undefined}
          initialStep={modalInitialStep}
          onClose={() => {
            setModalOpen(false);
            setEditingActivity(null);
          }}
          onSave={handleSaveActivity}
          onDismiss={handleDismissDraft}
        />
      ) : null}

      {summaryActivity ? (
        <ActivitySummaryModal
          activity={summaryActivity}
          onClose={() => setSummaryActivity(null)}
          onEdit={() => openEditModal(summaryActivity)}
          onDelete={() => handleDelete(summaryActivity.id)}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-ag-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-ag-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-ag-logo { display: flex; align-items: center; justify-content: center; }
        .exp-ag-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ag-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-ag-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-ag-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-ag-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-ag-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-ag-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-ag-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-ag-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-ag-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-ag-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-ag-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-ag-step-count { font-size: 15px; color: #717171; }
        .exp-ag-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-ag-save-exit:hover { background: #EBEBEB; }

        .exp-ag-content {
          width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-ag-heading {
          font-size: 34px; font-weight: 800; color: #222222; line-height: 1.25; margin: 0 0 12px;
        }
        .exp-ag-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 32px;
        }

        .exp-ag-timeline {
          position: relative; text-align: right; margin-bottom: 20px; padding-right: 28px;
        }
        .exp-ag-timeline-line {
          position: absolute; top: 32px; bottom: 32px; right: 8px; width: 2px; background: #EBEBEB;
        }
        .exp-ag-timeline--reorder .exp-ag-card { cursor: grab; }
        .exp-ag-card {
          position: relative; display: flex; align-items: center; gap: 16px; width: 100%;
          background: #FFFFFF; border: 1px solid #EBEBEB; border-radius: 16px; padding: 16px;
          margin-bottom: 16px; transition: border-color .15s, box-shadow .15s;
          cursor: pointer; font-family: inherit; text-align: right;
        }
        .exp-ag-card--incomplete { border-style: dashed; border-color: #DDDDDD; }
        .exp-ag-card:hover { border-color: #DDDDDD; box-shadow: 0 4px 16px rgba(0,0,0,0.06); }
        .exp-ag-card--dragging { opacity: 0.6; }
        .exp-ag-card-thumb {
          width: 64px; height: 64px; border-radius: 8px; object-fit: cover; flex-shrink: 0;
        }
        .exp-ag-card-thumb--placeholder {
          background: #F7F7F7; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ag-card-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
        .exp-ag-card-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-ag-card-title--muted { color: #717171; }
        .exp-ag-card-duration { font-size: 14px; color: #717171; }
        .exp-ag-card-duration--snippet { font-size: 13px; }

        .exp-ag-add-row {
          width: 100%; border: 1px solid #DDDDDD; border-radius: 16px; padding: 24px;
          display: flex; align-items: center; gap: 16px; cursor: pointer; background: #FFFFFF;
          font-family: inherit; text-align: right; transition: border-color .15s;
        }
        .exp-ag-add-row:hover { border-color: #222222; }
        .exp-ag-add-icon {
          width: 48px; height: 48px; border-radius: 12px; background: #F7F7F7;
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .exp-ag-add-text { font-size: 17px; font-weight: 600; color: #222222; }

        .exp-ag-reorder {
          border: none; background: transparent; color: #222222; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit; padding: 0;
        }
        .exp-ag-reorder:hover { text-decoration: underline; }
        .exp-ag-reorder--active { text-decoration: underline; }

        .exp-ag-modal-overlay, .exp-ag-summary-overlay {
          position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,0.4);
          display: flex; align-items: center; justify-content: center; padding: 24px;
        }
        .exp-ag-modal {
          width: 100%; max-width: 650px; max-height: 90vh; background: #FFFFFF; border-radius: 24px;
          box-shadow: 0 24px 64px rgba(0,0,0,0.18); display: flex; flex-direction: column; overflow: hidden;
        }
        .exp-ag-modal-header {
          padding: 24px 32px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-ag-modal-close, .exp-ag-modal-back {
          border: none; background: transparent; cursor: pointer; padding: 4px;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ag-modal-header-spacer { width: 28px; }
        .exp-ag-modal-progress {
          display: flex; gap: 4px; padding: 0 32px 16px; flex-shrink: 0;
        }
        .exp-ag-modal-progress-seg {
          flex: 1; height: 3px; border-radius: 9999px; background: #DDDDDD;
        }
        .exp-ag-modal-progress-seg--filled { background: #222222; }
        .exp-ag-modal-body {
          flex: 1; overflow-y: auto; padding: 60px 32px; text-align: center;
        }
        .exp-ag-modal-heading {
          font-size: 26px; font-weight: 700; color: #222222; margin: 0 0 40px; line-height: 1.35;
        }
        .exp-ag-title-input {
          width: 100%; border: none; outline: none; background: transparent;
          font-size: 32px; font-weight: 700; color: #222222; text-align: center; font-family: inherit;
        }
        .exp-ag-title-input::placeholder { color: #B0B0B0; }
        .exp-ag-char-counter { font-size: 14px; color: #717171; margin: 16px 0 0; }
        .exp-ag-decorative-letter {
          font-size: 72px; font-weight: 800; color: #EBEBEB; line-height: 1; margin-bottom: 16px;
          user-select: none;
        }
        .exp-ag-desc-input {
          width: 100%; border: none; outline: none; background: transparent; resize: vertical;
          font-size: 17px; color: #222222; text-align: center; font-family: inherit; line-height: 1.6;
          min-height: 120px;
        }
        .exp-ag-desc-input::placeholder { color: #B0B0B0; }
        .exp-ag-duration-stepper {
          display: flex; align-items: center; justify-content: center; gap: 24px;
        }
        .exp-ag-stepper-btn {
          width: 44px; height: 44px; border-radius: 9999px; border: 1px solid #DDDDDD;
          background: #FFFFFF; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ag-stepper-btn:hover { border-color: #222222; background: #F7F7F7; }
        .exp-ag-duration-value {
          font-size: 64px; font-weight: 800; color: #222222; min-width: 120px;
        }
        .exp-ag-duration-label { font-size: 16px; color: #717171; margin: 12px 0 0; }
        .exp-ag-upload-box {
          width: 100%; min-height: 200px; border: 2px dashed #DDDDDD; border-radius: 16px;
          background: #FAFAFA; display: flex; flex-direction: column; align-items: center;
          justify-content: center; gap: 12px; cursor: pointer; font-family: inherit;
          font-size: 16px; font-weight: 600; color: #222222; transition: border-color .15s, background .15s;
        }
        .exp-ag-upload-box:hover, .exp-ag-upload-box--drag {
          border-color: #222222; background: #F7F7F7;
        }
        .exp-ag-photo-scroll {
          display: flex; gap: 12px; overflow-x: auto; padding-bottom: 8px; justify-content: flex-start;
        }
        .exp-ag-photo-thumb {
          position: relative; flex-shrink: 0; width: 150px; height: 150px; border-radius: 12px;
          overflow: hidden; border: 2px solid transparent; padding: 0; cursor: pointer; background: none;
        }
        .exp-ag-photo-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .exp-ag-photo-thumb--selected { border-color: #222222; }
        .exp-ag-photo-check {
          position: absolute; top: 8px; left: 8px; width: 24px; height: 24px; border-radius: 9999px;
          background: #222222; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ag-photo-add {
          flex-shrink: 0; width: 150px; height: 150px; border-radius: 12px; border: 1px dashed #DDDDDD;
          background: #FAFAFA; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ag-modal-footer {
          padding: 20px 32px; border-top: 1px solid #EBEBEB; display: flex; justify-content: space-between;
          align-items: center; flex-shrink: 0;
        }
        .exp-ag-modal-tips {
          border: none; background: transparent; color: #222222; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit; padding: 0;
        }
        .exp-ag-modal-tips:hover { text-decoration: underline; }
        .exp-ag-modal-next {
          border: none; border-radius: 10px; padding: 12px 32px; background: #EBEBEB; color: #B0B0B0;
          font-size: 16px; font-weight: 600; cursor: not-allowed; font-family: inherit;
        }
        .exp-ag-modal-next--active { background: #222222; color: #FFFFFF; cursor: pointer; }
        .exp-ag-modal-next--active:hover { background: #333333; }

        .exp-ag-summary {
          position: relative; width: 100%; max-width: 500px; background: #FFFFFF; border-radius: 24px;
          padding: 32px; box-shadow: 0 24px 64px rgba(0,0,0,0.18); text-align: center;
        }
        .exp-ag-summary-close {
          position: absolute; top: 20px; left: 20px; border: none; background: transparent;
          cursor: pointer; padding: 4px; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ag-summary-title {
          font-size: 20px; font-weight: 700; color: #222222; margin: 0 0 24px;
        }
        .exp-ag-summary-preview {
          display: flex; justify-content: center; margin-bottom: 20px;
        }
        .exp-ag-summary-icon, .exp-ag-summary-photo {
          width: 100px; height: 100px; border-radius: 16px; background: #F7F7F7;
        }
        .exp-ag-summary-icon {
          display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ag-summary-photo { object-fit: cover; }
        .exp-ag-summary-details {
          max-height: 150px; overflow-y: auto; text-align: center; margin-bottom: 8px;
        }
        .exp-ag-summary-activity-title {
          display: block; font-size: 18px; font-weight: 700; color: #222222; margin-bottom: 8px;
        }
        .exp-ag-summary-desc {
          font-size: 14px; color: #717171; line-height: 1.6; margin: 0 0 8px;
        }
        .exp-ag-summary-duration { font-size: 14px; color: #717171; margin: 0; }
        .exp-ag-summary-empty { font-size: 14px; color: #717171; margin: 0; }
        .exp-ag-summary-edit {
          width: 100%; margin-top: 24px; border: none; border-radius: 12px; padding: 14px;
          background: #222222; color: #FFFFFF; font-size: 16px; font-weight: 600; cursor: pointer; font-family: inherit;
        }
        .exp-ag-summary-edit:hover { background: #333333; }
        .exp-ag-summary-delete {
          width: 100%; margin-top: 12px; border: none; background: transparent; color: #C13515;
          font-size: 15px; font-weight: 600; cursor: pointer; font-family: inherit; padding: 8px;
        }
        .exp-ag-summary-delete:hover { text-decoration: underline; }

        @media (max-width: 700px) {
          .exp-ag-content { padding-left: 20px; padding-right: 20px; }
          .exp-ag-heading { font-size: 28px; }
          .exp-ag-modal-body { padding: 40px 20px; }
        }
      `}</style>
    </div>
  );
}
