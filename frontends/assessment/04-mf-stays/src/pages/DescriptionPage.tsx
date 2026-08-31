import { useSaveAndExit } from '../components/becomeHost';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Frame,
  Gem,
  Image as ImageIcon,
  Landmark,
  TreePine,
  Warehouse,
} from 'lucide-react';

const MAX_LENGTH = 500;
const MAX_HIGHLIGHTS = 2;

type HighlightId = 'rare' | 'rustic' | 'nature' | 'memorable' | 'romantic' | 'historic';

type Highlight = {
  id: HighlightId;
  label: string;
  icon: React.ReactNode;
  sentence: string;
};

const HIGHLIGHTS: Highlight[] = [
  {
    id: 'rare',
    label: 'کمیاب',
    icon: <Gem size={18} strokeWidth={2} aria-hidden />,
    sentence: 'این اقامتگاه کمیاب، تجربه‌ای منحصربه‌فرد را برای شما رقم می‌زند.',
  },
  {
    id: 'rustic',
    label: 'روستایی',
    icon: <Warehouse size={18} strokeWidth={2} aria-hidden />,
    sentence: 'فضای روستایی و دل‌نشین این مکان، آرامشی بی‌نظیر دارد.',
  },
  {
    id: 'nature',
    label: 'در طبیعت',
    icon: <TreePine size={18} strokeWidth={2} aria-hidden />,
    sentence: 'در دل طبیعت، از هوای تازه و مناظر زیبا لذت ببرید.',
  },
  {
    id: 'memorable',
    label: 'به‌یادماندنی',
    icon: <ImageIcon size={18} strokeWidth={2} aria-hidden />,
    sentence: 'در این مکان به‌یادماندنی، لحظات فراموش‌نشدنی را تجربه خواهید کرد.',
  },
  {
    id: 'romantic',
    label: 'رمانتیک',
    icon: <Frame size={18} strokeWidth={2} aria-hidden />,
    sentence: 'فضای رمانتیک این مکان، مناسب لحظات خاص و صمیمی است.',
  },
  {
    id: 'historic',
    label: 'تاریخی',
    icon: <Landmark size={18} strokeWidth={2} aria-hidden />,
    sentence: 'بافت تاریخی این مکان، سفری به گذشته را برایتان رقم می‌زند.',
  },
];

function getPropertyTypeLabel(): string | null {
  const raw = sessionStorage.getItem('bh_property_type');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { label?: string };
    if (parsed?.label) return parsed.label;
  } catch {
    /* plain string label */
  }
  return raw.trim() || null;
}

function buildDescriptionFromHighlights(selectedIds: HighlightId[]): string {
  if (selectedIds.length === 0) return '';
  return selectedIds
    .map(id => HIGHLIGHTS.find(h => h.id === id)?.sentence)
    .filter(Boolean)
    .join(' ');
}

function toPersianDigits(value: number): string {
  return value.toString().replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function DescriptionPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'description' });
  const navigate = useNavigate();

  const [step, setStep] = useState<'highlights' | 'write'>('highlights');
  const [propertyLabel] = useState(() => getPropertyTypeLabel());
  const [selectedHighlights, setSelectedHighlights] = useState<HighlightId[]>([]);
  const [description, setDescription] = useState('');
  const [connected, setConnected] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setConnected(true);
    const handleOffline = () => setConnected(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const highlightsHeading = propertyLabel
    ? `حالا بیایید ${propertyLabel} خود را توصیف کنیم`
    : 'حالا بیایید اقامتگاه خود را توصیف کنیم';

  const canProceedWrite = description.trim().length >= 1;
  const atLimit = description.length >= MAX_LENGTH;

  function toggleHighlight(highlightId: HighlightId) {
    setSelectedHighlights(prev => {
      if (prev.includes(highlightId)) {
        return prev.filter(item => item !== highlightId);
      }
      if (prev.length >= MAX_HIGHLIGHTS) {
        return [...prev.slice(1), highlightId];
      }
      return [...prev, highlightId];
    });
  }

  function handleHighlightsNext() {
    setDescription(buildDescriptionFromHighlights(selectedHighlights));
    setStep('write');
  }

  function handleBack() {
    if (step === 'write') {
      setStep('highlights');
      return;
    }
    navigate(`/become-a-host/${id}/title`);
  }

  function handleNext() {
    if (step === 'highlights') {
      handleHighlightsNext();
      return;
    }
    sessionStorage.setItem('bh_listing_description', description.trim());
    navigate(`/become-a-host/${id}/finish-setup`);
  }

  const nextDisabled = step === 'write' && !canProceedWrite;

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        backgroundColor: '#FFFFFF',
        fontFamily: "'Vazirmatn', Tahoma, sans-serif",
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0 }}>
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="#FF385C"
            />
          </svg>
        </a>
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" className="de-pill-btn">
            سوالی دارید؟
          </button>
          <button type="button" className="de-pill-btn" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        {step === 'highlights' ? (
          <>
            <h1 style={{ fontSize: 32, fontWeight: 700, color: '#222222', margin: '0 0 12px', lineHeight: 1.25 }}>
              {highlightsHeading}
            </h1>
            <p style={{ fontSize: 16, color: '#717171', margin: '0 0 32px', lineHeight: 1.6 }}>
              تا ۲ ویژگی برجسته انتخاب کنید. از این‌ها برای شروع توضیحات شما استفاده می‌کنیم.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {HIGHLIGHTS.map(item => {
                const selected = selectedHighlights.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleHighlight(item.id)}
                    className={`de-highlight-pill${selected ? ' de-highlight-pill--selected' : ''}`}
                    aria-pressed={selected}
                  >
                    <span style={{ color: '#222222', display: 'flex' }}>{item.icon}</span>
                    <span style={{ fontSize: 15, fontWeight: 600, color: '#222222' }}>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 32, fontWeight: 700, color: '#222222', margin: '0 0 12px', lineHeight: 1.25 }}>
              توضیحات خود را بنویسید
            </h1>
            <p style={{ fontSize: 16, color: '#717171', margin: '0 0 32px', lineHeight: 1.6 }}>
              آنچه مکان شما را خاص می‌کند به اشتراک بگذارید.
            </p>

            <textarea
              value={description}
              onChange={e => {
                if (e.target.value.length <= MAX_LENGTH) setDescription(e.target.value);
              }}
              maxLength={MAX_LENGTH}
              dir="rtl"
              className="de-textarea"
              aria-label="توضیحات اقامتگاه"
            />

            <p
              style={{
                marginTop: 12,
                fontSize: 14,
                color: atLimit ? '#C13515' : '#717171',
                textAlign: 'left',
                fontVariantNumeric: 'tabular-nums',
                marginBottom: 0,
              }}
            >
              {toPersianDigits(description.length)}/۵۰۰
            </p>
          </>
        )}
      </main>

      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF' }}>
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222222' }} />
          <div style={{ flex: 1, backgroundColor: '#222222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDDDDD' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <button
            type="button"
            onClick={handleBack}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 15,
              fontWeight: 600,
              color: '#222222',
              textDecoration: 'underline',
              fontFamily: 'inherit',
              padding: 0,
            }}
          >
            بازگشت
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                borderRadius: 9999,
                border: '1px solid #DDDDDD',
                padding: '4px 12px',
                fontSize: 13,
                color: '#717171',
                backgroundColor: '#F7F7F7',
              }}
              aria-hidden
            >
              {connected ? 'متصل' : 'قطع شده'}
            </span>
            <button
              type="button"
              disabled={nextDisabled}
              onClick={handleNext}
              style={{
                backgroundColor: nextDisabled ? '#EBEBEB' : '#222222',
                color: nextDisabled ? '#B0B0B0' : '#FFFFFF',
                border: 'none',
                borderRadius: 12,
                padding: '14px 32px',
                fontSize: 16,
                fontWeight: 600,
                cursor: nextDisabled ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit',
                transition: 'background-color .15s',
              }}
              onMouseEnter={e => {
                if (!nextDisabled) e.currentTarget.style.backgroundColor = '#333333';
              }}
              onMouseLeave={e => {
                if (!nextDisabled) e.currentTarget.style.backgroundColor = '#222222';
              }}
            >
              بعدی
            </button>
          </div>
        </div>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .de-pill-btn {
          border: 1px solid #222222;
          border-radius: 9999px;
          padding: 10px 20px;
          background: transparent;
          color: #222222;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          transition: background-color .15s;
        }
        .de-pill-btn:hover { background-color: #F7F7F7; }

        .de-highlight-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          border: 1px solid #DDDDDD;
          border-radius: 9999px;
          padding: 12px 20px;
          background: #FFFFFF;
          cursor: pointer;
          font-family: inherit;
          transition: border-color .15s, background-color .15s;
        }
        .de-highlight-pill:hover { border-color: #717171; }
        .de-highlight-pill--selected {
          border-width: 2px;
          border-color: #222222;
          background: #F7F7F7;
        }

        .de-textarea {
          width: 100%;
          min-height: 350px;
          padding: 20px;
          border: 1px solid #DDDDDD;
          border-radius: 12px;
          font-size: 17px;
          color: #222222;
          background: #FFFFFF;
          font-family: inherit;
          line-height: 1.5;
          resize: vertical;
          outline: none;
          box-sizing: border-box;
          transition: border-color .15s, box-shadow .15s;
        }
        .de-textarea:focus {
          border-color: #222222;
          box-shadow: 0 0 0 3px rgba(34,34,34,0.08);
        }
      `}</style>
    </div>
  );
}
