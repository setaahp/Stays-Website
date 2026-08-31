import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Image as ImageIcon,
  List,
  LogOut,
  MapPin,
  User,
  X,
} from 'lucide-react';

type HoursEntry = {
  id: string;
  days: number[];
  fromMinutes: number;
  toMinutes: number;
};

const IRAN_DAYS = [
  { id: 0, label: 'شنبه' },
  { id: 1, label: 'یکشنبه' },
  { id: 2, label: 'دوشنبه' },
  { id: 3, label: 'سه‌شنبه' },
  { id: 4, label: 'چهارشنبه' },
  { id: 5, label: 'پنجشنبه' },
  { id: 6, label: 'جمعه' },
] as const;

const DEFAULT_DAYS = [0, 1, 2, 3, 4];
const DEFAULT_FROM = 9 * 60;
const DEFAULT_TO = 17 * 60;

const TIME_OPTIONS = Array.from({ length: (22 - 6) * 4 + 1 }, (_, i) => 6 * 60 + i * 15);

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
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

function formatTimeLabel(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const mm = toPersianDigits(String(m).padStart(2, '0'));
  if (totalMinutes < 12 * 60) {
    const hour = h === 0 ? 12 : h;
    return `${toPersianDigits(hour)}:${mm} صبح`;
  }
  const hour = h === 12 ? 12 : h - 12;
  return `${toPersianDigits(hour)}:${mm} عصر`;
}

function formatDayRange(days: number[]): string {
  if (days.length === 0) return '';
  const sorted = [...days].sort((a, b) => a - b);
  const labels = sorted.map(d => IRAN_DAYS[d]?.label ?? '');
  let contiguous = sorted.length > 1;
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] !== sorted[i - 1] + 1) contiguous = false;
  }
  if (contiguous) {
    return `${labels[0]} تا ${labels[labels.length - 1]}`;
  }
  if (sorted.length === 1) return labels[0];
  return labels.join('، ');
}

function formatTimeRange(fromMinutes: number, toMinutes: number): string {
  return `${formatTimeLabel(fromMinutes)} – ${formatTimeLabel(toMinutes)}`;
}

function createDefaultEntry(): HoursEntry {
  return {
    id: `hours-${Date.now()}`,
    days: [...DEFAULT_DAYS],
    fromMinutes: DEFAULT_FROM,
    toMinutes: DEFAULT_TO,
  };
}

function TimeDropdown({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (minutes: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <div ref={wrapRef} className="svc-av-time-field-wrap">
      <button type="button" className="svc-av-time-field" onClick={() => setOpen(v => !v)}>
        <span className="svc-av-time-field-inner">
          <span className="svc-av-time-label">{label}</span>
          <span className="svc-av-time-value">{formatTimeLabel(value)}</span>
        </span>
        <ChevronDown size={18} color="#717171" strokeWidth={2} aria-hidden />
      </button>
      {open ? (
        <div className="svc-av-time-list" role="listbox">
          {TIME_OPTIONS.map(minutes => {
            const selected = minutes === value;
            return (
              <button
                key={minutes}
                type="button"
                role="option"
                aria-selected={selected}
                className={`svc-av-time-option${selected ? ' svc-av-time-option--selected' : ''}`}
                onClick={() => {
                  onChange(minutes);
                  setOpen(false);
                }}
              >
                {formatTimeLabel(minutes)}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function BusinessHoursModal({
  initial,
  onClose,
  onSave,
  onRemove,
}: {
  initial: HoursEntry;
  onClose: () => void;
  onSave: (entry: HoursEntry) => void;
  onRemove: () => void;
}) {
  const [daysOpen, setDaysOpen] = useState(true);
  const [days, setDays] = useState<number[]>(initial.days);
  const [fromMinutes, setFromMinutes] = useState(initial.fromMinutes);
  const [toMinutes, setToMinutes] = useState(initial.toMinutes);

  const canSave = days.length > 0 && fromMinutes < toMinutes;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function toggleDay(dayId: number) {
    setDays(prev =>
      prev.includes(dayId) ? prev.filter(d => d !== dayId) : [...prev, dayId],
    );
  }

  function handleSave() {
    if (!canSave) return;
    onSave({ ...initial, days, fromMinutes, toMinutes });
  }

  return (
    <div className="svc-av-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-av-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-av-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="svc-av-modal-close" onClick={onClose} aria-label="بستن">
          <X size={20} color="#717171" strokeWidth={2} />
        </button>
        <h2 id="svc-av-modal-title" className="svc-av-modal-title">
          ساعات کاری
        </h2>

        <button
          type="button"
          className="svc-av-days-toggle"
          onClick={() => setDaysOpen(v => !v)}
          aria-expanded={daysOpen}
        >
          <span>روزها</span>
          {daysOpen ? (
            <ChevronUp size={18} color="#222222" strokeWidth={2} />
          ) : (
            <ChevronDown size={18} color="#222222" strokeWidth={2} />
          )}
        </button>

        {daysOpen ? (
          <div className="svc-av-days-grid">
            {IRAN_DAYS.map(day => {
              const selected = days.includes(day.id);
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => toggleDay(day.id)}
                  className={`svc-av-day-pill${selected ? ' svc-av-day-pill--selected' : ''}`}
                  aria-pressed={selected}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="svc-av-time-stack">
          <TimeDropdown label="از" value={fromMinutes} onChange={setFromMinutes} />
          <TimeDropdown label="تا" value={toMinutes} onChange={setToMinutes} />
        </div>

        <footer className="svc-av-modal-footer">
          <button type="button" className="svc-av-remove" onClick={onRemove}>
            حذف
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={handleSave}
            className={`svc-av-save${canSave ? ' svc-av-save--active' : ''}`}
          >
            ذخیره
          </button>
        </footer>
      </div>
    </div>
  );
}

export function ServiceAvailabilityPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'availability' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [entries, setEntries] = useState<HoursEntry[]>(() => [createDefaultEntry()]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<HoursEntry | null>(null);
  const [isNewEntry, setIsNewEntry] = useState(false);

  function openEdit(entry: HoursEntry) {
    setEditingEntry({ ...entry, days: [...entry.days] });
    setIsNewEntry(false);
    setModalOpen(true);
  }

  function openAdd() {
    setEditingEntry({
      id: `hours-${Date.now()}`,
      days: [],
      fromMinutes: DEFAULT_FROM,
      toMinutes: DEFAULT_TO,
    });
    setIsNewEntry(true);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingEntry(null);
  }

  function handleSaveEntry(entry: HoursEntry) {
    setEntries(prev => {
      if (isNewEntry) return [...prev, entry];
      return prev.map(item => (item.id === entry.id ? entry : item));
    });
    closeModal();
  }

  function handleRemoveEntry() {
    if (!editingEntry) return;
    if (isNewEntry) {
      closeModal();
      return;
    }
    setEntries(prev => prev.filter(item => item.id !== editingEntry.id));
    closeModal();
  }

  function handleNext() {
    sessionStorage.setItem(
      'svc_availability',
      JSON.stringify(
        entries.map(e => ({
          days: e.days,
          fromMinutes: e.fromMinutes,
          toMinutes: e.toMinutes,
        })),
      ),
    );
    navigate(`/services/become-a-host/${id}/discounts`);
  }

  return (
    <div dir="rtl" className="svc-av-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-av-sidebar" aria-label="مراحل">
        <a href="/" className="svc-av-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="svc-av-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="svc-av-steps">
          {[
            { icon: User, active: false },
            { icon: MapPin, active: false },
            { icon: ImageIcon, active: true },
            { icon: List, active: true },
            { icon: ClipboardList, active: false },
          ].map((step, index) => {
            const Icon = step.icon;
            return (
              <button
                key={index}
                type="button"
                className={`svc-av-step${step.active ? ' svc-av-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="svc-av-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-av-main">
        <header className="svc-av-topbar">
          <div className="svc-av-topbar-right">
            <button
              type="button"
              className="svc-av-back"
              onClick={() => navigate(`/services/become-a-host/${id}/offerings`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-av-step-meta">
              <span className="svc-av-step-title">پیشنهادها</span>
              <span className="svc-av-step-count">مرحله ۴ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-av-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="svc-av-content">
          <h1 className="svc-av-heading">ساعات کاری خود را تعیین کنید</h1>
          <p className="svc-av-subtitle">
            ساعات کاری شما برای همه پیشنهادها اعمال می‌شود.
            <br />
            می‌توانید بعداً ساعات سفارشی برای هر پیشنهاد تعیین کنید.
          </p>

          <div className="svc-av-entries">
            {entries.map(entry => (
              <button
                key={entry.id}
                type="button"
                className="svc-av-hours-card"
                onClick={() => openEdit(entry)}
              >
                <div className="svc-av-hours-text">
                  <span className="svc-av-hours-days">{formatDayRange(entry.days)}</span>
                  <span className="svc-av-hours-time">
                    {formatTimeRange(entry.fromMinutes, entry.toMinutes)}
                  </span>
                </div>
                <ChevronRight size={20} color="#717171" strokeWidth={2} aria-hidden />
              </button>
            ))}
          </div>

          <button type="button" className="svc-av-add-more" onClick={openAdd}>
            افزودن ساعات بیشتر
          </button>
        </main>

        <WizardFooterBar onNext={handleNext} />
      </div>

      {modalOpen && editingEntry ? (
        <BusinessHoursModal
          initial={editingEntry}
          onClose={closeModal}
          onSave={handleSaveEntry}
          onRemove={handleRemoveEntry}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-av-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-av-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-av-logo { display: flex; align-items: center; justify-content: center; }
        .svc-av-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-av-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-av-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-av-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-av-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .svc-av-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .svc-av-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-av-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-av-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-av-back:hover { border-color: #222222; background: #F7F7F7; }
        .svc-av-step-meta { display: flex; align-items: center; gap: 8px; }
        .svc-av-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-av-step-count { font-size: 15px; color: #717171; }
        .svc-av-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-av-save-exit:hover { background: #EBEBEB; }

        .svc-av-content {
          width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .svc-av-heading {
          font-size: 32px; font-weight: 800; color: #222222; margin: 0 0 12px; line-height: 1.3;
        }
        .svc-av-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 32px;
        }
        .svc-av-entries { display: flex; flex-direction: column; gap: 12px; text-align: right; }
        .svc-av-hours-card {
          width: 100%; border: 1px solid #DDDDDD; border-radius: 16px; padding: 20px 24px;
          background: #FFFFFF; display: flex; align-items: center; justify-content: space-between; gap: 16px;
          cursor: pointer; font-family: inherit; text-align: right; transition: border-color .15s;
        }
        .svc-av-hours-card:hover { border-color: #222222; }
        .svc-av-hours-text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        .svc-av-hours-days { font-size: 18px; font-weight: 700; color: #222222; }
        .svc-av-hours-time { font-size: 15px; color: #717171; }
        .svc-av-add-more {
          width: 100%; margin-top: 16px; border: none; border-radius: 12px; padding: 18px;
          background: #F7F7F7; font-size: 16px; font-weight: 600; color: #222222; cursor: pointer;
          font-family: inherit; transition: background-color .15s;
        }
        .svc-av-add-more:hover { background: #EFEFEF; }
        .svc-av-modal-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1000;
          display: flex; align-items: center; justify-content: center; padding: 24px;
        }
        .svc-av-modal {
          position: relative; width: 100%; max-width: 650px; background: #FFFFFF; border-radius: 24px;
          padding: 32px; box-shadow: 0 24px 64px rgba(0,0,0,0.18); box-sizing: border-box; text-align: right;
        }
        .svc-av-modal-close {
          position: absolute; top: 24px; left: 24px; border: none; background: transparent;
          cursor: pointer; padding: 4px; display: inline-flex;
        }
        .svc-av-modal-title {
          margin: 0 0 24px; font-size: 20px; font-weight: 700; color: #222222; text-align: center;
        }
        .svc-av-days-toggle {
          width: 100%; border: none; background: transparent; padding: 0; margin-bottom: 16px;
          display: flex; align-items: center; justify-content: space-between; cursor: pointer;
          font-family: inherit; font-size: 16px; font-weight: 700; color: #222222;
        }
        .svc-av-days-grid {
          display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 8px;
        }
        .svc-av-day-pill {
          border: 1px solid #DDDDDD; border-radius: 9999px; padding: 14px; font-size: 15px; font-weight: 600;
          color: #222222; text-align: center; cursor: pointer; background: #FFFFFF; font-family: inherit;
          transition: border-color .15s, background-color .15s;
        }
        .svc-av-day-pill--selected {
          border-width: 2px; border-color: #222222; background: #F7F7F7;
        }
        .svc-av-time-stack { display: flex; flex-direction: column; gap: 12px; margin-top: 24px; }
        .svc-av-time-field-wrap { position: relative; }
        .svc-av-time-field {
          width: 100%; border: 1px solid #DDDDDD; border-radius: 12px; padding: 16px 20px;
          background: #FFFFFF; display: flex; align-items: center; justify-content: space-between; gap: 12px;
          cursor: pointer; font-family: inherit; text-align: right;
        }
        .svc-av-time-field-inner { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
        .svc-av-time-label { font-size: 13px; color: #717171; }
        .svc-av-time-value { font-size: 16px; font-weight: 600; color: #222222; }
        .svc-av-time-list {
          position: absolute; left: 0; right: 0; top: calc(100% + 8px); z-index: 10;
          background: #FFFFFF; border: 1px solid #DDDDDD; border-radius: 12px;
          box-shadow: 0 12px 32px rgba(0,0,0,0.12); max-height: 220px; overflow-y: auto;
        }
        .svc-av-time-option {
          width: 100%; border: none; background: transparent; padding: 12px 20px; font-size: 15px;
          color: #222222; text-align: right; cursor: pointer; font-family: inherit;
        }
        .svc-av-time-option:hover { background: #F7F7F7; }
        .svc-av-time-option--selected { background: #222222; color: #FFFFFF; }
        .svc-av-time-option--selected:hover { background: #222222; }
        .svc-av-modal-footer {
          margin-top: 24px; display: flex; justify-content: space-between; align-items: center;
        }
        .svc-av-remove {
          border: none; background: transparent; color: #222222; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit; text-decoration: underline; padding: 0;
        }
        .svc-av-save {
          border: none; border-radius: 10px; padding: 12px 32px; background: #EBEBEB; color: #B0B0B0;
          font-size: 16px; font-weight: 600; cursor: not-allowed; font-family: inherit;
        }
        .svc-av-save--active { background: #222222; color: #FFFFFF; cursor: pointer; }
        .svc-av-save--active:hover { background: #333333; }

        @media (max-width: 700px) {
          .svc-av-content { padding-left: 20px; padding-right: 20px; }
          .svc-av-days-grid { grid-template-columns: repeat(2, 1fr); }
        }
      `}</style>
    </div>
  );
}
