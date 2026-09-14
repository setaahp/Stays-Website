import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';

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

const MAX_LENGTH = 50;

export function TitlePage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'title' });
  const navigate = useNavigate();
  const [propertyLabel] = useState(() => getPropertyTypeLabel());
  const [title, setTitle] = useState('');

  const heading = propertyLabel
    ? `حالا بیایید برای ${propertyLabel} خود یک عنوان انتخاب کنیم`
    : 'حالا بیایید برای اقامتگاه خود یک عنوان انتخاب کنیم';

  const canProceed = title.trim().length >= 1;
  const atLimit = title.length >= MAX_LENGTH;

  function handleChange(value: string) {
    if (value.length > MAX_LENGTH) return;
    setTitle(value);
  }

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        backgroundColor: '#FFF',
        fontFamily: "'Vazirmatn', 'Vazir', Tahoma, sans-serif",
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0 }}>
        <WizardBrandLink size={32} />
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" className="ti-pill-btn">سوالی دارید؟</button>
          <button type="button" className="ti-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, color: '#222', margin: '0 0 12px', lineHeight: 1.25 }}>
          {heading}
        </h1>
        <p style={{ fontSize: 16, color: '#717171', margin: '0 0 32px', lineHeight: 1.6 }}>
          عنوان‌های کوتاه بهتر هستند— با آن بازی کنید، همیشه می‌توانید بعداً آن را تغییر دهید.
        </p>

        <textarea
          value={title}
          onChange={e => handleChange(e.target.value)}
          maxLength={MAX_LENGTH}
          dir="rtl"
          className="ti-textarea"
          aria-label="عنوان اقامتگاه"
        />

        <p
          style={{
            marginTop: 12,
            fontSize: 14,
            color: atLimit ? '#C13515' : '#717171',
            textAlign: 'left',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {title.length}/{MAX_LENGTH}
        </p>
      </main>

      <WizardFooterBar
        sidebarWidth={0}
        progress={{ filled: 2, total: 3 }}
        onBack={() => navigate(`/become-a-host/${id}/photos`)}
        onNext={() => {
          sessionStorage.setItem('bh_listing_title', title.trim());
          navigate(`/become-a-host/${id}/description`);
        }}
        nextDisabled={!canProceed}
      />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .ti-pill-btn { border: 1px solid #222; border-radius: 9999px; padding: 10px 20px; background: transparent; color: #222; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background-color .15s; }
        .ti-pill-btn:hover { background-color: #F7F7F7; }
        .ti-textarea {
          width: 100%;
          min-height: 200px;
          padding: 20px;
          border: 1px solid #DDD;
          border-radius: 12px;
          font-size: 18px;
          color: #222;
          background: #FFF;
          font-family: inherit;
          line-height: 1.5;
          resize: vertical;
          outline: none;
          box-sizing: border-box;
          transition: border-color .15s, box-shadow .15s;
        }
        .ti-textarea:focus {
          border-color: #222;
          box-shadow: 0 0 0 3px rgba(34,34,34,0.08);
        }
      `}</style>
    </div>
  );
}
