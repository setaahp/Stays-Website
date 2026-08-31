import { useSaveAndExit, WizardUploadAuthNotice } from '../components/becomeHost';
import { uploadHostPhoto } from '../becomeHost/uploadMedia';
import { resolveMediaUrl } from '../lib/mediaUrl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ClipboardList,
  Image as ImageIcon,
  ImagePlus,
  List,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';

type ServiceCategoryId =
  | 'catering'
  | 'chef'
  | 'hair'
  | 'makeup'
  | 'massage'
  | 'training'
  | 'photography'
  | 'prepared-meals'
  | 'spa';

type PriceType = 'per-guest' | 'flat';

type Offering = {
  id: string;
  title: string;
  photoUrl: string;
  price: number;
  description: string;
  priceType: PriceType;
  guestLimit: number | null;
  durationMinutes: number | null;
};

const TITLE_PLACEHOLDERS: Record<ServiceCategoryId, string> = {
  makeup: 'آرایش ملایم طبیعی',
  hair: 'براشینگ و حالت‌دهی',
  chef: 'شام دو نفره',
  catering: 'پذیرایی ۱۰ نفر',
  massage: 'ماساژ آرامش‌بخش',
  training: 'جلسه شخصی ۶۰ دقیقه',
  photography: 'عکاسی پرتره',
  'prepared-meals': 'ناهار خانگی',
  spa: 'پکیج اسپا پایه',
};

const TITLE_MAX = 32;

function getCategoryId(): ServiceCategoryId {
  try {
    const raw = sessionStorage.getItem('svc_category');
    if (!raw) return 'makeup';
    const parsed = JSON.parse(raw) as { id?: string };
    const id = parsed.id as ServiceCategoryId;
    return TITLE_PLACEHOLDERS[id] ? id : 'makeup';
  } catch {
    return 'makeup';
  }
}

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'س';
}

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function formatToman(amount: number): string {
  return `${toPersianDigits(amount.toLocaleString('en-US'))} تومان`;
}

function parsePriceInput(value: string): number {
  const digits = toLatinDigits(value).replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

const DESC_MAX = 200;
const MAX_GUEST_CAPACITY = 100;
const HOUR_OPTIONS = Array.from({ length: 13 }, (_, i) => i);
const MINUTE_OPTIONS = [0, 15, 30, 45];

function calcServiceFee(basePrice: number): number {
  if (basePrice <= 0) return 0;
  return Math.round((basePrice * 0.03) / 1000) * 1000;
}

function formatDurationLabel(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${toPersianDigits(hours)} ساعت و ${toPersianDigits(minutes)} دقیقه`;
}

function splitDuration(totalMinutes: number): { hours: number; minutes: number } {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const snapped = MINUTE_OPTIONS.reduce((prev, cur) =>
    Math.abs(cur - minutes) < Math.abs(prev - minutes) ? cur : prev,
  );
  return { hours: Math.min(12, hours), minutes: snapped };
}

function PriceBreakdownSubModal({
  priceType,
  priceInput,
  onPriceInputChange,
  onClose,
  onSave,
}: {
  priceType: PriceType;
  priceInput: string;
  onPriceInputChange: (value: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const basePrice = parsePriceInput(priceInput);
  const serviceFee = calcServiceFee(basePrice);
  const youEarn = Math.max(0, basePrice - serviceFee);
  const canSave = basePrice > 0;
  const title = priceType === 'per-guest' ? 'قیمت به ازای هر مهمان' : 'قیمت ثابت';

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function updatePrice(raw: string) {
    const amount = parsePriceInput(raw);
    onPriceInputChange(amount ? toPersianDigits(amount.toLocaleString('en-US')) : '');
  }

  return (
    <div className="svc-of-sub-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-of-sub-modal svc-of-sub-modal--price"
        role="dialog"
        aria-modal="true"
        onClick={e => e.stopPropagation()}
      >
        <header className="svc-of-sub-header">
          <button type="button" className="svc-of-sub-help" aria-label="راهنما">
            ?
          </button>
          <h3 className="svc-of-sub-title">{title}</h3>
          <button type="button" className="svc-of-sub-close" onClick={onClose} aria-label="بستن">
            <X size={20} color="#717171" strokeWidth={2} />
          </button>
        </header>

        <div className="svc-of-sub-body">
          <div className="svc-of-sub-price-edit">
            {editing ? (
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                value={priceInput}
                onChange={e => updatePrice(e.target.value)}
                onBlur={() => setEditing(false)}
                className="svc-of-sub-price-input"
                aria-label="قیمت"
              />
            ) : (
              <button type="button" className="svc-of-sub-price-display" onClick={() => setEditing(true)}>
                {formatToman(basePrice)}
              </button>
            )}
            <button type="button" className="svc-of-sub-pencil" onClick={() => setEditing(true)} aria-label="ویرایش قیمت">
              <Pencil size={18} color="#717171" strokeWidth={2} />
            </button>
          </div>

          {showBreakdown ? (
            <>
              <div className="svc-of-breakdown">
                <div className="svc-of-breakdown-row">
                  <span>قیمت پایه</span>
                  <span>{formatToman(basePrice)}</span>
                </div>
                <div className="svc-of-breakdown-row">
                  <span>کارمزد خدمات ساباط</span>
                  <span>-{toPersianDigits(serviceFee.toLocaleString('en-US'))} تومان</span>
                </div>
                <div className="svc-of-breakdown-divider" />
                <div className="svc-of-breakdown-row svc-of-breakdown-row--bold">
                  <span>درآمد شما</span>
                  <span>{formatToman(youEarn)}</span>
                </div>
              </div>
              <button type="button" className="svc-of-show-toggle" onClick={() => setShowBreakdown(false)}>
                <ChevronUp size={16} color="#222222" strokeWidth={2} />
                نمایش کمتر
              </button>
            </>
          ) : (
            <button type="button" className="svc-of-show-toggle" onClick={() => setShowBreakdown(true)}>
              <ChevronDown size={16} color="#222222" strokeWidth={2} />
              نمایش بیشتر
            </button>
          )}
        </div>

        <footer className="svc-of-sub-footer">
          <button type="button" className="svc-of-tips">نکات بیشتر</button>
          <button
            type="button"
            disabled={!canSave}
            onClick={onSave}
            className={`svc-of-sub-save${canSave ? ' svc-of-sub-save--active' : ''}`}
          >
            ذخیره
          </button>
        </footer>
      </div>
    </div>
  );
}

function DurationSubModal({
  initialMinutes,
  onClose,
  onSave,
}: {
  initialMinutes: number;
  onClose: () => void;
  onSave: (totalMinutes: number) => void;
}) {
  const initial = splitDuration(initialMinutes);
  const [hours, setHours] = useState(initial.hours);
  const [minutes, setMinutes] = useState(initial.minutes);

  return (
    <div className="svc-of-sub-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-of-sub-modal svc-of-sub-modal--compact"
        role="dialog"
        aria-modal="true"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="svc-of-sub-close svc-of-sub-close--compact" onClick={onClose} aria-label="بستن">
          <X size={20} color="#717171" strokeWidth={2} />
        </button>
        <h3 className="svc-of-sub-title svc-of-sub-title--compact">تعیین مدت‌زمان</h3>

        <div className="svc-of-duration-grid">
          <label className="svc-of-select-field">
            <span className="svc-of-select-label">ساعت</span>
            <div className="svc-of-select-box">
              <select value={hours} onChange={e => setHours(Number(e.target.value))} className="svc-of-select">
                {HOUR_OPTIONS.map(h => (
                  <option key={h} value={h}>{toPersianDigits(h)}</option>
                ))}
              </select>
              <ChevronDown size={16} color="#222222" strokeWidth={2} aria-hidden />
            </div>
          </label>
          <label className="svc-of-select-field">
            <span className="svc-of-select-label">دقیقه</span>
            <div className="svc-of-select-box">
              <select value={minutes} onChange={e => setMinutes(Number(e.target.value))} className="svc-of-select">
                {MINUTE_OPTIONS.map(m => (
                  <option key={m} value={m}>{toPersianDigits(m)}</option>
                ))}
              </select>
              <ChevronDown size={16} color="#222222" strokeWidth={2} aria-hidden />
            </div>
          </label>
        </div>

        <button
          type="button"
          className="svc-of-sub-save-full"
          onClick={() => onSave(hours * 60 + minutes)}
        >
          ذخیره
        </button>
      </div>
    </div>
  );
}

function GuestCountSubModal({
  initialGuests,
  onClose,
  onSave,
}: {
  initialGuests: number;
  onClose: () => void;
  onSave: (guests: number) => void;
}) {
  const [guests, setGuests] = useState(Math.max(1, initialGuests));

  return (
    <div className="svc-of-sub-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-of-sub-modal svc-of-sub-modal--compact"
        role="dialog"
        aria-modal="true"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="svc-of-sub-close svc-of-sub-close--compact" onClick={onClose} aria-label="بستن">
          <X size={20} color="#717171" strokeWidth={2} />
        </button>
        <h3 className="svc-of-sub-title svc-of-sub-title--compact">تعداد مهمانان</h3>

        <div className="svc-of-guest-stepper">
          <button
            type="button"
            className="svc-of-guest-stepper-btn"
            onClick={() => setGuests(v => Math.max(1, v - 1))}
            aria-label="کاهش"
          >
            −
          </button>
          <span className="svc-of-guest-stepper-value">{toPersianDigits(guests)}</span>
          <button
            type="button"
            className="svc-of-guest-stepper-btn"
            onClick={() => setGuests(v => Math.min(MAX_GUEST_CAPACITY, v + 1))}
            aria-label="افزایش"
          >
            +
          </button>
        </div>
        <p className="svc-of-guest-helper">
          شما می‌توانید تا {toPersianDigits(MAX_GUEST_CAPACITY)} مهمان میزبانی کنید.
        </p>

        <button type="button" className="svc-of-sub-save-full" onClick={() => onSave(guests)}>
          ذخیره
        </button>
      </div>
    </div>
  );
}

function AddOfferingModal({
  categoryId,
  onClose,
  onSave,
}: {
  categoryId: ServiceCategoryId;
  onClose: () => void;
  onSave: (offering: Omit<Offering, 'id'>) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [descEditing, setDescEditing] = useState(false);
  const [priceInput, setPriceInput] = useState('');
  const [priceType, setPriceType] = useState<PriceType>('per-guest');
  const [guestLimit, setGuestLimit] = useState<number | null>(null);
  const [durationMinutes, setDurationMinutes] = useState<number | null>(null);
  const [subModal, setSubModal] = useState<'price' | 'duration' | 'guests' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoUrlRef = useRef<string | null>(null);
  photoUrlRef.current = photoUrl;

  const placeholder = TITLE_PLACEHOLDERS[categoryId];
  const remaining = TITLE_MAX - title.length;
  const canProceedStep1 = Boolean(photoUrl && !uploading && title.trim().length > 0);
  const price = parsePriceInput(priceInput);
  const canSave = price > 0;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (subModal) setSubModal(null);
        else onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, subModal]);

  useEffect(() => {
    return () => {
      if (photoUrlRef.current?.startsWith('blob:')) URL.revokeObjectURL(photoUrlRef.current);
    };
  }, []);

  async function handlePhotoPick(files: FileList | null) {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (photoUrl?.startsWith('blob:')) URL.revokeObjectURL(photoUrl);
    const preview = URL.createObjectURL(file);
    setPhotoUrl(preview);
    setUploading(true);
    setUploadError(null);
    try {
      const uploaded = await uploadHostPhoto(file);
      URL.revokeObjectURL(preview);
      setPhotoUrl(uploaded.url);
    } catch (e) {
      URL.revokeObjectURL(preview);
      setPhotoUrl(null);
      setUploadError(e instanceof Error ? e.message : 'آپلود تصویر ممکن نشد.');
    } finally {
      setUploading(false);
    }
  }

  function handleStep1Next() {
    if (!canProceedStep1) return;
    setStep(2);
  }

  function handleRemove() {
    if (photoUrl?.startsWith('blob:')) URL.revokeObjectURL(photoUrl);
    onClose();
  }

  function handleSave() {
    if (!canSave || !photoUrl) return;
    onSave({
      title: title.trim(),
      photoUrl,
      price,
      description: description.trim(),
      priceType,
      guestLimit,
      durationMinutes,
    });
  }

  return (
    <div
      className="svc-of-modal-overlay"
      role="presentation"
      onClick={() => {
        if (!subModal) onClose();
      }}
    >
      <div
        className="svc-of-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-of-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <header className="svc-of-modal-header">
          <button type="button" className="svc-of-modal-close" onClick={onClose} aria-label="بستن">
            <X size={20} color="#717171" strokeWidth={2} />
          </button>
          <h2 id="svc-of-modal-title" className="svc-of-modal-header-title">
            {step === 1 ? 'افزودن عکس و عنوان' : 'افزودن جزئیات'}
          </h2>
        </header>

        {step === 1 ? (
          <>
            <div className="svc-of-modal-body">
              <WizardUploadAuthNotice />
              <div className="svc-of-upload-wrap">
                <button
                  type="button"
                  className="svc-of-upload-box"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="انتخاب عکس"
                >
                  {photoUrl ? (
                    <img src={resolveMediaUrl(photoUrl) ?? photoUrl} alt="" className="svc-of-upload-preview" />
                  ) : (
                    <ImagePlus size={32} color="#717171" strokeWidth={1.8} />
                  )}
                </button>
                <button
                  type="button"
                  className="svc-of-upload-plus"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="افزودن عکس"
                >
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={e => {
                    handlePhotoPick(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>

              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value.slice(0, TITLE_MAX))}
                placeholder={placeholder}
                className="svc-of-title-input"
                aria-label="عنوان پیشنهاد"
              />
              <p className="svc-of-char-count">
                {toPersianDigits(remaining)}/۳۲ کاراکتر باقی‌مانده
              </p>
              {uploadError ? <p className="svc-of-upload-error">{uploadError}</p> : null}
              {uploading ? <p className="svc-of-upload-status">در حال آپلود…</p> : null}
            </div>

            <footer className="svc-of-modal-footer">
              <button type="button" className="svc-of-tips">نکات بیشتر</button>
              <button
                type="button"
                disabled={!canProceedStep1}
                onClick={handleStep1Next}
                className={`svc-of-modal-next${canProceedStep1 ? ' svc-of-modal-next--active' : ''}`}
              >
                بعدی
              </button>
            </footer>
          </>
        ) : (
          <>
            <div className="svc-of-modal-body svc-of-modal-body--details">
              <div className="svc-of-details-avatar">
                {photoUrl ? (
                  <img src={resolveMediaUrl(photoUrl) ?? photoUrl} alt="" className="svc-of-details-avatar-img" />
                ) : (
                  <ImagePlus size={28} color="#717171" strokeWidth={1.8} />
                )}
              </div>

              <div className="svc-of-detail-cards">
                <div className="svc-of-detail-card">
                  <h3 className="svc-of-detail-card-title">توضیحات</h3>
                  {descEditing || description.trim() ? (
                    <textarea
                      value={description}
                      onChange={e => setDescription(e.target.value.slice(0, DESC_MAX))}
                      onBlur={() => {
                        if (!description.trim()) setDescEditing(false);
                      }}
                      className="svc-of-detail-textarea"
                      placeholder="توضیحات پیشنهاد خود را بنویسید..."
                      rows={3}
                      autoFocus={descEditing && !description.trim()}
                    />
                  ) : (
                    <button
                      type="button"
                      className="svc-of-detail-placeholder"
                      onClick={() => setDescEditing(true)}
                    >
                      افزودن توضیحات
                    </button>
                  )}
                </div>

                <div className="svc-of-detail-card">
                  <h3 className="svc-of-detail-card-title">قیمت</h3>
                  <div className="svc-of-price-row">
                    <div className="svc-of-price-type-wrap">
                      <select
                        value={priceType}
                        onChange={e => setPriceType(e.target.value as PriceType)}
                        className="svc-of-price-type"
                        aria-label="نوع قیمت"
                      >
                        <option value="per-guest">بر اساس هر مهمان</option>
                        <option value="flat">قیمت ثابت</option>
                      </select>
                      <ChevronDown size={16} color="#222222" strokeWidth={2} aria-hidden />
                    </div>
                    <button
                      type="button"
                      className="svc-of-price-display"
                      onClick={() => setSubModal('price')}
                    >
                      {formatToman(price)}
                    </button>
                  </div>
                  <button type="button" className="svc-of-show-more" onClick={() => setSubModal('price')}>
                    <ChevronDown size={14} color="#222222" strokeWidth={2} />
                    نمایش بیشتر
                  </button>
                </div>

                <div className="svc-of-detail-card svc-of-detail-card--row">
                  <h3 className="svc-of-detail-card-title">تعداد مهمانان</h3>
                  {guestLimit !== null ? (
                    <button
                      type="button"
                      className="svc-of-detail-value"
                      onClick={() => setSubModal('guests')}
                    >
                      {toPersianDigits(guestLimit)} مهمان
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="svc-of-detail-action"
                      onClick={() => setSubModal('guests')}
                    >
                      تعیین محدودیت مهمان
                    </button>
                  )}
                </div>

                <div className="svc-of-detail-card svc-of-detail-card--row">
                  <h3 className="svc-of-detail-card-title">مدت‌زمان</h3>
                  {durationMinutes !== null ? (
                    <button
                      type="button"
                      className="svc-of-detail-value"
                      onClick={() => setSubModal('duration')}
                    >
                      {formatDurationLabel(durationMinutes)}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="svc-of-detail-action"
                      onClick={() => setSubModal('duration')}
                    >
                      تعیین مدت‌زمان
                    </button>
                  )}
                </div>
              </div>
            </div>

            <footer className="svc-of-modal-footer">
              <button type="button" className="svc-of-remove" onClick={handleRemove}>
                حذف
              </button>
              <button
                type="button"
                disabled={!canSave}
                onClick={handleSave}
                className={`svc-of-modal-done${canSave ? ' svc-of-modal-done--active' : ''}`}
              >
                تایید
              </button>
            </footer>
          </>
        )}
      </div>

      {subModal === 'price' ? (
        <PriceBreakdownSubModal
          priceType={priceType}
          priceInput={priceInput}
          onPriceInputChange={setPriceInput}
          onClose={() => setSubModal(null)}
          onSave={() => setSubModal(null)}
        />
      ) : null}

      {subModal === 'duration' ? (
        <DurationSubModal
          initialMinutes={durationMinutes ?? 60}
          onClose={() => setSubModal(null)}
          onSave={total => {
            setDurationMinutes(total);
            setSubModal(null);
          }}
        />
      ) : null}

      {subModal === 'guests' ? (
        <GuestCountSubModal
          initialGuests={guestLimit ?? 1}
          onClose={() => setSubModal(null)}
          onSave={guests => {
            setGuestLimit(guests);
            setSubModal(null);
          }}
        />
      ) : null}
    </div>
  );
}

export function ServiceOfferingsPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'offerings' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const categoryId = useMemo(() => getCategoryId(), []);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const offeringsRef = useRef(offerings);
  offeringsRef.current = offerings;

  const canProceed =
    offerings.length >= 1 && offerings.every(o => Number(o.price) > 0);

  useEffect(() => {
    return () => {
      offeringsRef.current.forEach(o => {
        if (o.photoUrl.startsWith('blob:')) URL.revokeObjectURL(o.photoUrl);
      });
    };
  }, []);

  function handleSaveOffering(data: Omit<Offering, 'id'>) {
    setOfferings(prev => [
      ...prev,
      { ...data, id: `${Date.now()}-${Math.random().toString(36).slice(2)}` },
    ]);
    setModalOpen(false);
  }

  function removeOffering(offeringId: string) {
    setOfferings(prev => {
      const target = prev.find(o => o.id === offeringId);
      if (target?.photoUrl.startsWith('blob:')) URL.revokeObjectURL(target.photoUrl);
      return prev.filter(o => o.id !== offeringId);
    });
  }

  function handleNext() {
    if (!canProceed) return;
    sessionStorage.setItem(
      'svc_offerings',
      JSON.stringify(
        offerings.map(o => ({
          title: o.title,
          photoUrl: o.photoUrl,
          price: o.price,
          description: o.description,
          priceType: o.priceType,
          guestLimit: o.guestLimit,
          durationMinutes: o.durationMinutes,
        })),
      ),
    );
    navigate(`/services/become-a-host/${id}/availability`);
  }

  return (
    <div dir="rtl" className="svc-of-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-of-sidebar" aria-label="مراحل">
        <a href="/" className="svc-of-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="svc-of-sidebar-avatar" aria-hidden>{avatarLetter}</div>
        <nav className="svc-of-steps">
          {[
            { icon: User, active: false },
            { icon: MapPin, active: false },
            { icon: ImageIcon, active: false },
            { icon: List, active: true },
            { icon: ClipboardList, active: false },
          ].map((step, index) => {
            const Icon = step.icon;
            return (
              <button
                key={index}
                type="button"
                className={`svc-of-step${step.active ? ' svc-of-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="svc-of-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-of-main">
        <header className="svc-of-topbar">
          <div className="svc-of-topbar-right">
            <button
              type="button"
              className="svc-of-back"
              onClick={() => navigate(`/services/become-a-host/${id}/photos`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-of-step-meta">
              <span className="svc-of-step-title">پیشنهادها</span>
              <span className="svc-of-step-count">مرحله ۴ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-of-save-exit" onClick={saveAndExit}>ذخیره و خروج</button>
        </header>

        <main className="svc-of-content">
          <h1 className="svc-of-heading">پیشنهادهای شما</h1>
          <p className="svc-of-subtitle">
            حداقل یکی اضافه کنید. با یک گزینه مقرون‌به‌صرفه شروع کنید
            <br />
            تا مهمانان بیشتری جذب کنید.
          </p>

          <div className="svc-of-list">
            {offerings.length === 0 ? (
              <button type="button" className="svc-of-empty-card" onClick={() => setModalOpen(true)}>
                <span className="svc-of-empty-icon">
                  <Plus size={22} color="#222222" strokeWidth={2.4} />
                </span>
                <span>افزودن اولین پیشنهاد شما</span>
              </button>
            ) : (
              <>
                {offerings.map(offering => (
                  <div key={offering.id} className="svc-of-item">
                    <img src={resolveMediaUrl(offering.photoUrl) ?? offering.photoUrl} alt="" className="svc-of-item-thumb" />
                    <div className="svc-of-item-text">
                      <span className="svc-of-item-title">{offering.title}</span>
                      <span className="svc-of-item-price">{formatToman(offering.price)}</span>
                      {offering.description ? (
                        <span className="svc-of-item-desc">{offering.description}</span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      className="svc-of-item-delete"
                      onClick={() => removeOffering(offering.id)}
                      aria-label="حذف پیشنهاد"
                    >
                      <Trash2 size={18} color="#717171" strokeWidth={2} />
                    </button>
                  </div>
                ))}
                <button type="button" className="svc-of-add-more" onClick={() => setModalOpen(true)}>
                  <span className="svc-of-empty-icon svc-of-empty-icon--small">
                    <Plus size={18} color="#222222" strokeWidth={2.4} />
                  </span>
                  <span>افزودن پیشنهاد دیگر</span>
                </button>
              </>
            )}
          </div>
        </main>

        <footer className="svc-of-footer">
          <div />
          <button
            type="button"
            disabled={!canProceed}
            onClick={handleNext}
            className={`svc-of-next${canProceed ? ' svc-of-next--active' : ''}`}
          >
            بعدی
          </button>
        </footer>
      </div>

      {modalOpen ? (
        <AddOfferingModal
          categoryId={categoryId}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveOffering}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .svc-of-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-of-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-of-logo { display: flex; align-items: center; justify-content: center; }
        .svc-of-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-of-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-of-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-of-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-of-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .svc-of-main { flex: 1; min-width: 0; display: flex; flex-direction: column; min-height: 100vh; }
        .svc-of-topbar {
          padding:  24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-of-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-of-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-of-back:hover { border-color: #222222; background: #F7F7F7; }
        .svc-of-step-meta { display: flex; align-items: center; gap: 8px; }
        .svc-of-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-of-step-count { font-size: 15px; color: #717171; }
        .svc-of-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-of-save-exit:hover { background: #EBEBEB; }
        .svc-of-content {
          flex: 1; width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .svc-of-heading {
          font-size: 32px; font-weight: 800; color: #222222; margin: 0 0 12px;
        }
        .svc-of-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 32px;
        }
        .svc-of-list { display: flex; flex-direction: column; gap: 12px; text-align: right; }
        .svc-of-empty-card, .svc-of-add-more {
          border: 1px dashed #DDDDDD; border-radius: 16px; padding: 24px; background: #FFFFFF;
          display: flex; align-items: center; gap: 16px; cursor: pointer; font-family: inherit;
          width: 100%; text-align: right; transition: border-color .15s;
        }
        .svc-of-empty-card:hover, .svc-of-add-more:hover { border-color: #222222; }
        .svc-of-empty-card { font-size: 17px; font-weight: 600; color: #222222; }
        .svc-of-add-more { font-size: 15px; font-weight: 600; color: #222222; padding: 18px 20px; }
        .svc-of-empty-icon {
          width: 48px; height: 48px; border-radius: 12px; background: #F7F7F7;
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .svc-of-empty-icon--small { width: 40px; height: 40px; }
        .svc-of-item {
          border: 1px solid #DDDDDD; border-radius: 16px; padding: 16px 20px;
          display: flex; align-items: center; gap: 16px; background: #FFFFFF;
        }
        .svc-of-item-thumb {
          width: 56px; height: 56px; border-radius: 12px; object-fit: cover; flex-shrink: 0;
        }
        .svc-of-item-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
        .svc-of-item-title { font-size: 17px; font-weight: 700; color: #222222; }
        .svc-of-item-price { font-size: 15px; color: #717171; }
        .svc-of-item-desc {
          font-size: 13px; color: #717171; line-height: 1.4;
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .svc-of-item-delete {
          border: none; background: transparent; cursor: pointer; padding: 6px; flex-shrink: 0;
        }
        .svc-of-footer {
          border-top: 1px solid #EBEBEB; padding: 24px 40px; display: flex; justify-content: space-between;
          align-items: center; flex-shrink: 0;
        }
        .svc-of-next {
          border: none; border-radius: 10px; padding: 14px 32px; background: #EBEBEB; color: #B0B0B0;
          font-size: 16px; font-weight: 600; cursor: not-allowed; font-family: inherit;
        }
        .svc-of-next--active { background: #222222; color: #FFFFFF; cursor: pointer; }
        .svc-of-next--active:hover { background: #333333; }

        .svc-of-modal-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1000;
          display: flex; align-items: center; justify-content: center; padding: 24px;
        }
        .svc-of-modal {
          width: 100%; max-width: 600px; max-height: 85vh; background: #FFFFFF; border-radius: 24px;
          box-shadow: 0 24px 64px rgba(0,0,0,0.18); display: flex; flex-direction: column; overflow: hidden;
        }
        .svc-of-modal-header {
          position: relative; padding: 24px 32px; border-bottom: 1px solid #EBEBEB; text-align: center;
        }
        .svc-of-modal-close {
          position: absolute; top: 24px; left: 24px; border: none; background: transparent;
          cursor: pointer; padding: 4px; display: inline-flex;
        }
        .svc-of-modal-header-title {
          margin: 0; font-size: 18px; font-weight: 700; color: #222222;
        }
        .svc-of-modal-body { padding: 40px 32px; text-align: center; flex-shrink: 0; }
        .svc-of-modal-body--details {
          padding: 32px; text-align: right; overflow-y: auto; flex: 1; min-height: 0;
        }
        .svc-of-details-avatar {
          width: 60px; height: 60px; border-radius: 9999px; background: #F7F7F7;
          display: flex; align-items: center; justify-content: center; margin: 0 auto 24px; overflow: hidden;
        }
        .svc-of-details-avatar-img { width: 100%; height: 100%; object-fit: cover; }
        .svc-of-detail-cards { display: flex; flex-direction: column; gap: 16px; }
        .svc-of-detail-card {
          border: 1px solid #DDDDDD; border-radius: 16px; padding: 20px 24px; text-align: right;
        }
        .svc-of-detail-card--row {
          display: flex; align-items: center; justify-content: space-between; gap: 16px;
        }
        .svc-of-detail-card-title {
          margin: 0 0 8px; font-size: 17px; font-weight: 700; color: #222222;
        }
        .svc-of-detail-card--row .svc-of-detail-card-title { margin: 0; flex-shrink: 0; }
        .svc-of-detail-placeholder, .svc-of-detail-action {
          border: none; background: transparent; padding: 0; font-size: 15px; color: #717171;
          cursor: pointer; font-family: inherit; text-align: right;
        }
        .svc-of-detail-placeholder:hover, .svc-of-detail-action:hover { color: #222222; }
        .svc-of-detail-textarea {
          width: 100%; border: 1px solid #EBEBEB; border-radius: 12px; padding: 12px 14px;
          font-size: 15px; color: #222222; font-family: inherit; resize: vertical; min-height: 80px;
          outline: none; box-sizing: border-box;
        }
        .svc-of-detail-textarea:focus { border-color: #222222; }
        .svc-of-price-row {
          display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
        }
        .svc-of-price-type-wrap {
          position: relative; display: inline-flex; align-items: center;
        }
        .svc-of-price-type {
          appearance: none; background: #F7F7F7; border: none; border-radius: 9999px;
          padding: 10px 36px 10px 16px; font-size: 14px; font-weight: 600; color: #222222;
          font-family: inherit; cursor: pointer;
        }
        .svc-of-price-type-wrap svg {
          position: absolute; left: 12px; pointer-events: none;
        }
        .svc-of-price-display {
          border: none; background: transparent; font-size: 32px; font-weight: 800; color: #222222;
          font-family: inherit; text-align: left; direction: ltr; padding: 0; min-width: 120px;
          cursor: pointer;
        }
        .svc-of-show-more, .svc-of-show-toggle {
          border: none; background: transparent; color: #222222; font-size: 14px; font-weight: 600;
          cursor: pointer; font-family: inherit; display: inline-flex; align-items: center; gap: 6px;
          margin-top: 12px; padding: 0;
        }
        .svc-of-detail-value {
          border: none; background: transparent; color: #222222; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit; padding: 0;
        }
        .svc-of-detail-value:hover { text-decoration: underline; }

        .svc-of-sub-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.35); z-index: 1100;
          display: flex; align-items: center; justify-content: center; padding: 24px;
        }
        .svc-of-sub-modal {
          width: 100%; background: #FFFFFF; border-radius: 24px; box-shadow: 0 24px 64px rgba(0,0,0,0.2);
          overflow: hidden;
        }
        .svc-of-sub-modal--price { max-width: 480px; }
        .svc-of-sub-modal--compact { max-width: 500px; padding: 32px; position: relative; text-align: center; }
        .svc-of-sub-header {
          position: relative; display: flex; align-items: center; justify-content: center;
          padding: 20px 24px; border-bottom: 1px solid #EBEBEB;
        }
        .svc-of-sub-title {
          margin: 0; font-size: 18px; font-weight: 700; color: #222222;
        }
        .svc-of-sub-title--compact { font-size: 20px; margin-bottom: 24px; }
        .svc-of-sub-help {
          position: absolute; left: 20px; width: 28px; height: 28px; border-radius: 9999px;
          border: 1px solid #DDDDDD; background: #FFFFFF; color: #717171; font-size: 14px;
          font-weight: 700; cursor: pointer; font-family: inherit;
        }
        .svc-of-sub-close {
          position: absolute; right: 20px; border: none; background: transparent; cursor: pointer; padding: 4px;
        }
        .svc-of-sub-close--compact { left: 20px; right: auto; top: 20px; }
        .svc-of-sub-body { padding: 24px; text-align: center; }
        .svc-of-sub-price-edit {
          display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 20px;
        }
        .svc-of-sub-price-display, .svc-of-sub-price-input {
          border: none; background: transparent; font-size: 40px; font-weight: 800; color: #222222;
          font-family: inherit; text-align: center; padding: 0; min-width: 160px;
        }
        .svc-of-sub-price-input { outline: none; width: 220px; direction: ltr; }
        .svc-of-sub-pencil {
          border: none; background: transparent; cursor: pointer; padding: 4px; display: inline-flex;
        }
        .svc-of-breakdown {
          border: 1px solid #DDDDDD; border-radius: 12px; padding: 20px; text-align: right;
        }
        .svc-of-breakdown-row {
          display: flex; justify-content: space-between; gap: 12px; font-size: 15px; color: #222222;
          margin-bottom: 12px;
        }
        .svc-of-breakdown-row--bold { font-weight: 700; margin-bottom: 0; }
        .svc-of-breakdown-divider { height: 1px; background: #EBEBEB; margin: 12px 0; }
        .svc-of-sub-footer {
          padding: 16px 24px; border-top: 1px solid #EBEBEB; display: flex; justify-content: space-between;
          align-items: center;
        }
        .svc-of-sub-save {
          border: none; border-radius: 10px; padding: 12px 28px; background: #EBEBEB; color: #B0B0B0;
          font-size: 16px; font-weight: 600; cursor: not-allowed; font-family: inherit;
        }
        .svc-of-sub-save--active { background: #222222; color: #FFFFFF; cursor: pointer; }
        .svc-of-sub-save--active:hover { background: #333333; }
        .svc-of-sub-save-full {
          width: 100%; margin-top: 24px; border: none; border-radius: 12px; padding: 16px;
          background: #222222; color: #FFFFFF; font-size: 16px; font-weight: 600; cursor: pointer;
          font-family: inherit;
        }
        .svc-of-sub-save-full:hover { background: #333333; }
        .svc-of-duration-grid {
          display: grid; grid-template-columns: 1fr 1fr; gap: 16px; text-align: right;
        }
        .svc-of-select-field { display: block; }
        .svc-of-select-label {
          display: block; font-size: 13px; color: #717171; margin-bottom: 8px;
        }
        .svc-of-select-box {
          position: relative; border: 1px solid #DDDDDD; border-radius: 12px; padding: 16px;
        }
        .svc-of-select {
          width: 100%; border: none; background: transparent; font-size: 16px; font-weight: 600;
          color: #222222; font-family: inherit; appearance: none; outline: none; cursor: pointer;
          padding-left: 24px;
        }
        .svc-of-select-box svg { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); pointer-events: none; }
        .svc-of-guest-stepper {
          display: flex; align-items: center; justify-content: center; gap: 24px;
        }
        .svc-of-guest-stepper-btn {
          width: 44px; height: 44px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          color: #222222; font-size: 22px; font-weight: 600; cursor: pointer; font-family: inherit;
          display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-of-guest-stepper-btn:hover { border-color: #222222; background: #F7F7F7; }
        .svc-of-guest-stepper-value { font-size: 56px; font-weight: 800; color: #222222; min-width: 80px; }
        .svc-of-guest-helper { font-size: 15px; color: #717171; margin: 16px 0 0; }
        .svc-of-upload-wrap { position: relative; width: 140px; margin: 0 auto; }
        .svc-of-upload-box {
          width: 140px; height: 140px; border-radius: 16px; background: #F7F7F7; border: none;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; overflow: hidden;
        }
        .svc-of-upload-preview { width: 100%; height: 100%; object-fit: cover; }
        .svc-of-upload-plus {
          position: absolute; bottom: -4px; left: -4px; width: 32px; height: 32px; border-radius: 9999px;
          background: #222222; border: 2px solid #FFFFFF; display: inline-flex; align-items: center;
          justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-of-title-input {
          width: 100%; margin-top: 24px; border: none; outline: none; background: transparent;
          font-size: 28px; font-weight: 700; color: #222222; text-align: center; font-family: inherit;
        }
        .svc-of-title-input::placeholder { color: #B0B0B0; }
        .svc-of-char-count { margin: 12px 0 0; font-size: 14px; color: #717171; }
        .svc-of-modal-footer {
          padding: 20px 32px; border-top: 1px solid #EBEBEB; display: flex; justify-content: space-between;
          align-items: center; flex-shrink: 0;
        }
        .svc-of-tips, .svc-of-remove {
          border: none; background: transparent; color: #222222; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit; text-decoration: underline; padding: 0;
        }
        .svc-of-modal-next, .svc-of-modal-done {
          border: none; border-radius: 10px; padding: 12px 28px; background: #EBEBEB; color: #B0B0B0;
          font-size: 16px; font-weight: 600; cursor: not-allowed; font-family: inherit;
        }
        .svc-of-modal-done { padding: 12px 32px; }
        .svc-of-modal-next--active, .svc-of-modal-done--active {
          background: #222222; color: #FFFFFF; cursor: pointer;
        }
        .svc-of-modal-next--active:hover, .svc-of-modal-done--active:hover { background: #333333; }
        @media (max-width: 700px) {
          .svc-of-content { padding-left: 20px; padding-right: 20px; }
        }
      `}</style>
    </div>
  );
}
