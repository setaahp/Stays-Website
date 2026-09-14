import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  createFlowId,
  experienceFlowPath,
  filterIranCities,
  serviceFlowPath,
  WizardResumeBanner,
} from '../components/becomeHost';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';
import { IconServices, IconSparkles, IconX } from '../design-system/icons';
import { BhIconSlot } from '../becomeHost/shared';
/* ─────────────────────────────────────────────
   Step 2: Confirm address form
───────────────────────────────────────────── */
interface AddressForm {
  street: string;
  line2: string;
  postalCode: string;
  province: string;
  city: string;
}

function FieldRow({
  label, value, onChange, placeholder, type = 'text', disabled = false, isLast = false,
}: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; type?: string; disabled?: boolean; isLast?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div
      style={{
        padding: '14px 20px',
        borderBottom: isLast ? 'none' : '1px solid #DDD',
        position: 'relative',
        transition: 'box-shadow .15s',
        boxShadow: focused ? 'inset 0 0 0 2px #222' : 'none',
        borderRadius: isLast ? '0 0 12px 12px' : 0,
        backgroundColor: disabled ? '#FAFAFA' : '#FFF',
      }}
    >
      <label style={{ display: 'block', fontSize: 12, color: '#717171', marginBottom: 4, fontWeight: 500 }}>
        {label}
      </label>
      {disabled ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 16, color: '#222' }}>{value}</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#717171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      ) : (
        <input
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          dir="rtl"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            width: '100%', border: 'none', outline: 'none', padding: 0,
            fontSize: 16, color: '#222', backgroundColor: 'transparent',
            fontFamily: "'Vazirmatn', Tahoma, sans-serif", boxSizing: 'border-box',
          }}
        />
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Confirmation popup (layer on top of form modal)
───────────────────────────────────────────── */
function AddressConfirmPopup({
  form, onEdit, onConfirm,
}: {
  form: AddressForm;
  onEdit: () => void;
  onConfirm: () => void;
}) {
  const summary = [form.city, form.province, form.street]
    .filter(Boolean).join('، ');

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1100,
        backgroundColor: 'rgba(0,0,0,0.35)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
    >
      <div
        dir="rtl"
        style={{
          backgroundColor: '#FFF', borderRadius: 24, maxWidth: 450, width: '100%',
          padding: '40px 32px', boxShadow: '0 32px 80px rgba(0,0,0,0.22), 0 4px 16px rgba(0,0,0,0.10)',
          fontFamily: "'Vazirmatn', Tahoma, sans-serif", textAlign: 'center', position: 'relative',
        }}
      >
        {/* Close X — top-left in RTL */}
        <button
          onClick={onEdit} aria-label="بستن"
          style={{ position: 'absolute', top: 16, left: 16, background: 'none', border: 'none', cursor: 'pointer', padding: 6, borderRadius: 8, color: '#717171', display: 'flex', alignItems: 'center', transition: 'color .15s' }}
          onMouseEnter={e => { e.currentTarget.style.color = '#222'; }}
          onMouseLeave={e => { e.currentTarget.style.color = '#717171'; }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Pink circle with house icon */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
          <div style={{ width: 56, height: 56, borderRadius: 9999, backgroundColor: '#FF385C', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
              <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z" />
              <polyline points="9 21 9 12 15 12 15 21" />
            </svg>
          </div>
        </div>

        {/* Title */}
        <h3 style={{ fontSize: 22, fontWeight: 700, color: '#222', margin: '0 0 12px' }}>
          آیا آدرس شما درست است؟
        </h3>

        {/* Address summary */}
        <p style={{ fontSize: 15, color: '#6A6A6A', lineHeight: 1.6, margin: '0 0 28px' }}>
          {summary || 'آدرس وارد شده'}
        </p>

        {/* Buttons row */}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center' }}>
          <button
            onClick={onEdit}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: '#222', padding: '14px 8px', fontFamily: 'inherit', textDecoration: 'none', transition: 'text-decoration .1s' }}
            onMouseEnter={e => { e.currentTarget.style.textDecoration = 'underline'; }}
            onMouseLeave={e => { e.currentTarget.style.textDecoration = 'none'; }}
          >
            ویرایش آدرس
          </button>
          <button
            onClick={onConfirm}
            style={{ backgroundColor: '#222', color: '#FFF', border: 'none', borderRadius: 12, padding: '14px 24px', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', transition: 'background-color .15s' }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#333'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#222'; }}
          >
            بله، درست است
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmAddressStep({
  initialCity, initialProvince, onBack, onClose,
}: {
  initialCity: string; initialProvince: string; onBack: () => void; onClose: () => void;
}) {
  const navigate = useNavigate();
  const [form, setForm] = useState<AddressForm>({
    street: '', line2: '', postalCode: '',
    province: initialProvince, city: initialCity,
  });
  const [showPopup, setShowPopup] = useState(false);
  // Show warning once user has attempted to submit with incomplete data
  const [attempted, setAttempted] = useState(false);

  const isValid = form.street.trim() !== '' && form.postalCode.trim() !== '';
  // Warn if attempted and postal code looks suspicious (too short)
  const warnAddress = attempted && form.postalCode.trim().length > 0 && form.postalCode.trim().length < 5;

  function handleSubmit() {
    setAttempted(true);
    if (!isValid) return;
    setShowPopup(true);
  }

  function handleConfirm() {
    sessionStorage.setItem('bh_address', `${form.city}، ${form.province}، ایران`);
    sessionStorage.setItem('bh_address_detail', JSON.stringify(form));
    setShowPopup(false);
    onClose();
    const flowId = sessionStorage.getItem('bh_flow_id') || createFlowId();
    sessionStorage.setItem('bh_flow_id', flowId);
    navigate(`/become-a-host/${flowId}/about-your-place`);
  }

  function set(key: keyof AddressForm) {
    return (v: string) => setForm(f => ({ ...f, [key]: v }));
  }

  return (
    <>
      {/* Top bar: back (right in RTL) + close (left in RTL) */}
      <div style={{ position: 'relative', marginBottom: 8 }}>
        <button onClick={onBack} aria-label="بازگشت"
          style={{ position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 6, borderRadius: 8, color: '#717171', display: 'flex', alignItems: 'center', transition: 'color .15s' }}
          onMouseEnter={e => { e.currentTarget.style.color = '#222'; }}
          onMouseLeave={e => { e.currentTarget.style.color = '#717171'; }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
            <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
          </svg>
        </button>
        <button onClick={onClose} aria-label="بستن"
          style={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 6, borderRadius: 8, color: '#717171', display: 'flex', alignItems: 'center', transition: 'color .15s' }}
          onMouseEnter={e => { e.currentTarget.style.color = '#222'; }}
          onMouseLeave={e => { e.currentTarget.style.color = '#717171'; }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <div style={{ height: 36 }} />
      </div>

      <h2 style={{ fontSize: 28, fontWeight: 700, color: '#222', textAlign: 'center', margin: '0 0 32px' }}>
        آدرس خود را تایید کنید
      </h2>

      {/* Connected field group */}
      <div style={{ border: '1px solid #DDD', borderRadius: 12, overflow: 'hidden' }}>
        <FieldRow label="کشور / منطقه" value="ایران" onChange={() => {}} disabled />
        <FieldRow label="آدرس (خیابان، کوچه، پلاک)" value={form.street} onChange={set('street')} />
        <FieldRow label="واحد، طبقه" value={form.line2} onChange={set('line2')} placeholder="(اختیاری)" />
        <FieldRow label="کد پستی" value={form.postalCode} onChange={set('postalCode')} type="tel" />
        <FieldRow label="استان" value={form.province} onChange={set('province')} />
        <FieldRow label="شهر" value={form.city} onChange={set('city')} isLast />
      </div>

      {/* Validation warning row */}
      {warnAddress && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, padding: '0 4px' }}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#C13515" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" style={{ flexShrink: 0 }}>
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span style={{ fontSize: 14, color: '#C13515' }}>آدرس شما شناسایی نشد</span>
        </div>
      )}

      {/* Submit button */}
      <button
        onClick={handleSubmit}
        disabled={!isValid}
        style={{
          marginTop: 32, width: '100%', height: 56, borderRadius: 12, border: 'none',
          fontWeight: 600, fontSize: 16, cursor: isValid ? 'pointer' : 'not-allowed',
          backgroundColor: isValid ? '#222' : '#EBEBEB',
          color: isValid ? '#FFF' : '#B0B0B0',
          fontFamily: "'Vazirmatn', Tahoma, sans-serif",
          transition: 'background-color .15s',
        }}
        onMouseEnter={e => { if (isValid) e.currentTarget.style.backgroundColor = '#333'; }}
        onMouseLeave={e => { if (isValid) e.currentTarget.style.backgroundColor = '#222'; }}
      >
        بعدی
      </button>

      {/* Confirmation popup — renders above everything */}
      {showPopup && (
        <AddressConfirmPopup
          form={form}
          onEdit={() => setShowPopup(false)}
          onConfirm={handleConfirm}
        />
      )}
    </>
  );
}

/* ─────────────────────────────────────────────
   Modal 1: Address search with live suggestions
───────────────────────────────────────────── */
function AddressSearchModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<'search' | 'confirm'>('search');
  const [query, setQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('');
  const overlayRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    if (step === 'search') {
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [step]);

  const suggestions = useMemo(() => filterIranCities(query), [query]);
  function handleSelect(city: string, province: string) {
    setSelectedCity(city);
    setSelectedProvince(province);
    setQuery(`${city}، ${province}`);
    setStep('confirm');
  }

  function handleClear() {
    setQuery('');
    setSelectedCity('');
    setSelectedProvince('');
    inputRef.current?.focus();
  }

  const showSuggestions = query.trim().length > 0 && suggestions.length > 0 && step === 'search';

  return (
    <div
      ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        backgroundColor: 'rgba(0,0,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
    >
      <div
        dir="rtl" role="dialog" aria-modal="true"
        style={{
          backgroundColor: '#FFF', borderRadius: 24, maxWidth: 650, width: '100%',
          padding: 40, boxShadow: '0 24px 64px rgba(0,0,0,0.18), 0 4px 16px rgba(0,0,0,0.10)',
          fontFamily: "'Vazirmatn', Tahoma, sans-serif", position: 'relative',
          maxHeight: '90vh', overflowY: 'auto',
        }}
      >
        {/* ── Step 2: Confirm address ── */}
        {step === 'confirm' && (
          <ConfirmAddressStep
            initialCity={selectedCity}
            initialProvince={selectedProvince}
            onBack={() => setStep('search')}
            onClose={onClose}
          />
        )}

        {/* ── Step 1: City search ── */}
        {step === 'search' && (
          <>
            {/* Close button — top-left (RTL) */}
            <button
              onClick={onClose} aria-label="بستن"
              style={{
                position: 'absolute', top: 20, left: 20, background: 'none', border: 'none',
                cursor: 'pointer', padding: 6, borderRadius: 8, color: '#717171',
                display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'color .15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.color = '#222'; }}
              onMouseLeave={e => { e.currentTarget.style.color = '#717171'; }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <h2 style={{ fontSize: 28, fontWeight: 700, color: '#222', textAlign: 'center', margin: '0 0 32px' }}>
              آدرس خود را وارد کنید
            </h2>

            {/* Search input with clear button */}
            <div style={{ position: 'relative' }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#222" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="20" height="20"
                style={{ position: 'absolute', right: 20, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', zIndex: 1 }}>
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={inputRef} type="text" value={query}
                onChange={e => { setQuery(e.target.value); setSelectedCity(''); setSelectedProvince(''); }}
                placeholder="آدرس خود را وارد کنید" dir="rtl"
                style={{
                  width: '100%', height: 56, borderRadius: 9999, border: '1px solid #DDD',
                  paddingRight: 52, paddingLeft: query ? 44 : 20,
                  fontSize: 16, color: '#222', outline: 'none',
                  transition: 'box-shadow .15s, border-color .15s', backgroundColor: '#FFF',
                  fontFamily: 'inherit', boxSizing: 'border-box',
                }}
                onFocus={e => { e.currentTarget.style.borderColor = '#222'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(34,34,34,.08)'; }}
                onBlur={e => { e.currentTarget.style.borderColor = '#DDD'; e.currentTarget.style.boxShadow = 'none'; }}
              />
              {query && (
                <button onClick={handleClear} aria-label="پاک کردن"
                  style={{
                    position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)',
                    background: '#E0E0E0', border: 'none', borderRadius: '50%',
                    width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', padding: 0, transition: 'background .15s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = '#BDBDBD'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#E0E0E0'; }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>

            {/* Suggestions */}
            {showSuggestions && (
              <div style={{ marginTop: 16 }}>
                <p style={{ fontSize: 13, fontWeight: 500, color: '#717171', margin: '0 4px 8px' }}>پیشنهادها</p>
                <div style={{ maxHeight: 320, overflowY: 'auto', borderRadius: 12 }}>
                  {suggestions.map((s, i) => (
                    <button key={`${s.city}-${s.province}-${i}`} onClick={() => handleSelect(s.city, s.province)}
                      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 16, padding: '12px', borderRadius: 12, border: 'none', backgroundColor: 'transparent', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'right', transition: 'background-color .12s' }}
                      onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F7F7F7'; }}
                      onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                    >
                      <div style={{ flexShrink: 0, width: 40, height: 40, borderRadius: 8, backgroundColor: '#F7F7F7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#717171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                        <span style={{ fontSize: 16, fontWeight: 700, color: '#222' }}>{s.city}</span>
                        <span style={{ fontSize: 14, color: '#717171' }}>{s.province}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Current location row */}
            <button
              onClick={() => navigator.geolocation?.getCurrentPosition(p => console.log('Location:', p.coords), e => console.warn(e))}
              style={{ marginTop: showSuggestions ? 8 : 24, width: '100%', display: 'flex', alignItems: 'center', gap: 16, padding: '8px 12px', borderRadius: 12, border: 'none', backgroundColor: 'transparent', cursor: 'pointer', fontFamily: 'inherit', transition: 'background-color .15s', textAlign: 'right' }}
              onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F7F7F7'; }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
            >
              <div style={{ flexShrink: 0, width: 40, height: 40, borderRadius: 8, backgroundColor: '#F7F7F7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#222" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
                  <polygon points="3 11 22 2 13 21 11 13 3 11" />
                </svg>
              </div>
              <span style={{ fontSize: 16, fontWeight: 500, color: '#222' }}>استفاده از موقعیت مکانی فعلی من</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Modal 2: Host type chooser
───────────────────────────────────────────── */
type HostType = 'experience' | 'service' | null;

function HostTypeModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<HostType>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  function handleNext() {
    if (!selected) return;
    const flowId = createFlowId();
    onClose();
    if (selected === 'experience') {
      navigate(experienceFlowPath(flowId, 'category'));
      return;
    }
    navigate(serviceFlowPath(flowId, 'category'));
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const cards: {
    id: HostType;
    label: string;
    subtitle: string;
    icon: typeof IconSparkles;
  }[] = [
    {
      id: 'experience',
      label: 'تجربه جدید',
      subtitle: 'ایجاد تجربه برای مهمان‌ها',
      icon: IconSparkles,
    },
    {
      id: 'service',
      label: 'سرویس جدید',
      subtitle: 'ارائه سرویس به مهمان‌ها',
      icon: IconServices,
    },
  ];

  return (
    <div
      ref={overlayRef}
      dir="rtl"
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, backgroundColor: 'rgba(0,0,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="host-type-modal-title"
        style={{
          backgroundColor: '#FFF',
          borderRadius: 24,
          maxWidth: 700,
          width: '100%',
          boxShadow: '0 24px 64px rgba(0,0,0,.18), 0 4px 16px rgba(0,0,0,.10)',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: "'Vazirmatn', 'Vazir', Tahoma, sans-serif",
          overflow: 'hidden',
          textAlign: 'center',
        }}
      >
        <div style={{ padding: '24px 40px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 4, borderRadius: 8,
                color: '#717171', display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'color .15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.color = '#222'; }}
              onMouseLeave={e => { e.currentTarget.style.color = '#717171'; }}
            >
              <IconX size={18} />
            </button>
          </div>
          <h2
            id="host-type-modal-title"
            style={{
              fontSize: '1.35rem',
              fontWeight: 700,
              color: '#222',
              textAlign: 'center',
              margin: '8px 0 40px',
              fontFamily: 'inherit',
            }}
          >
            شروع میزبانی
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, paddingBottom: 32 }}>
            {cards.map(c => {
              const Icon = c.icon;
              const isSelected = selected === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(c.id)}
                  style={{
                    border: isSelected ? '2px solid #222' : '1.5px solid #DDD',
                    borderRadius: 16,
                    padding: '48px 24px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 24,
                    minHeight: 340,
                    cursor: 'pointer',
                    backgroundColor: '#FFF',
                    transition: 'border-color .15s, background-color .15s',
                    outline: 'none',
                    fontFamily: 'inherit',
                    color: 'inherit',
                  }}
                  onMouseEnter={e => {
                    if (!isSelected) {
                      e.currentTarget.style.borderColor = '#FF385C';
                      e.currentTarget.style.backgroundColor = 'rgba(255, 56, 92, 0.06)';
                    }
                  }}
                  onMouseLeave={e => {
                    if (!isSelected) {
                      e.currentTarget.style.borderColor = '#DDD';
                      e.currentTarget.style.backgroundColor = '#FFF';
                    }
                  }}
                >
                  <BhIconSlot className="bh-chooser__card-icon">
                    <Icon size={16} />
                  </BhIconSlot>
                  <strong style={{ fontSize: '0.875rem', lineHeight: 1.3, fontWeight: 700, color: '#222' }}>
                    {c.label}
                  </strong>
                  <span style={{ fontSize: '0.6875rem', color: '#717171', lineHeight: 1.35 }}>
                    {c.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ borderTop: '1px solid #EBEBEB', padding: '24px 40px', display: 'flex', justifyContent: 'flex-start' }}>
          <button
            type="button"
            onClick={handleNext}
            disabled={!selected}
            style={{
              padding: '12px 24px',
              borderRadius: 9999,
              border: 'none',
              fontWeight: 600,
              fontSize: 15,
              cursor: selected ? 'pointer' : 'not-allowed',
              backgroundColor: selected ? '#222' : '#EBEBEB',
              color: selected ? '#FFF' : '#B0B0B0',
              transition: 'background-color .15s, color .15s',
              fontFamily: 'inherit',
            }}
          >
            بعدی
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Page: /become-a-host/address
───────────────────────────────────────────── */
export function BecomeHostAddressPage() {
  const [addressModal, setAddressModal] = useState(false);
  const [hostTypeModal, setHostTypeModal] = useState(false);

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh', width: '100%', backgroundColor: '#FFF',
        fontFamily: "'Vazirmatn', 'Vazir', Tahoma, sans-serif", position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* ── Sabat logo — fixed top-right (RTL) ── */}
      <header style={{ position: 'fixed', top: 0, right: 0, zIndex: 50, padding: '24px 40px' }}>
        <WizardBrandLink size={32} />
      </header>
      {/* ── 2-column grid ── */}
      <div className="bha-grid">
        {/* RIGHT COLUMN — text content (first in DOM = right in RTL) */}
        <div className="bha-text-col">
          <div style={{ maxWidth: 560, width: '100%' }}>
            <h1 className="bha-heading">
              راه‌اندازی آگهی<br />اقامتگاه ساباط
            </h1>

            <p className="bha-sub">
              ساخت یک آگهی خوب آسان است— بیایید با آدرستان شروع کنیم.
            </p>

            {/* Search input — readOnly, click opens address modal */}
            <div style={{ position: 'relative', maxWidth: 440, margin: '40px auto 0' }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#222" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="20" height="20"
                style={{ position: 'absolute', right: 20, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', zIndex: 1 }}>
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text" readOnly
                onClick={() => setAddressModal(true)}
                placeholder="آدرس خود را وارد کنید"
                dir="rtl"
                className="bha-input"
              />
            </div>

            {/* Link — opens host type modal */}
            <p style={{ marginTop: 24, fontSize: 15, color: '#6A6A6A', maxWidth: 440, marginLeft: 'auto', marginRight: 'auto' }}>
              میزبان اقامتگاه نیستید؟{' '}
              <a href="#" onClick={e => { e.preventDefault(); setHostTypeModal(true); }}
                style={{ fontWeight: 700, textDecoration: 'underline', color: '#222', cursor: 'pointer' }}>
                میزبان یک تجربه یا سرویس باشید.
              </a>
            </p>

            <WizardResumeBanner flow="stay" />
          </div>
        </div>

        {/* LEFT COLUMN — image (second in DOM = left in RTL) */}
        <div className="bha-image-col">
          <div className="bha-image-card">
            <img
              src="https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?w=1200&q=80&auto=format&fit=crop"
              alt="Colorful Victorian row houses"
              className="bha-image"
            />
          </div>
        </div>
      </div>

      {/* Modals */}
      {addressModal && <AddressSearchModal onClose={() => setAddressModal(false)} />}
      {hostTypeModal && <HostTypeModal onClose={() => setHostTypeModal(false)} />}

      {/* Scoped styles */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800&display=swap');

        .bha-grid {
          display: grid;
          grid-template-columns: 1fr;
          min-height: 100vh;
        }
        .bha-text-col {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
          padding: 80px clamp(24px, 4vw, 48px) 80px clamp(40px, 8vw, 80px);
        }
        .bha-heading {
          font-size: clamp(32px, 4.5vw, 56px);
          font-weight: 800;
          line-height: 1.15;
          color: #222;
          letter-spacing: 0.01em;
          margin: 0;
        }
        .bha-sub {
          margin-top: 24px;
          font-size: 18px;
          color: #6A6A6A;
          line-height: 1.6;
          max-width: 440px;
          margin-left: auto;
          margin-right: auto;
        }
        .bha-input {
          width: 100%;
          height: 56px;
          border-radius: 9999px;
          border: 1px solid #DDD;
          padding-right: 52px;
          padding-left: 20px;
          font-size: 16px;
          color: #222;
          outline: none;
          cursor: pointer;
          transition: box-shadow .15s ease, border-color .15s ease;
          background-color: #FFF;
          font-family: inherit;
          box-sizing: border-box;
        }
        .bha-input::placeholder {
          color: #717171;
        }
        .bha-input:hover {
          box-shadow: 0 2px 8px rgba(0,0,0,0.10);
          border-color: #B0B0B0;
        }
        .bha-image-col {
          display: none;
          padding: 40px;
          align-items: stretch;
        }
        .bha-image-card {
          flex: 1;
          border-radius: 40px;
          overflow: hidden;
          min-height: 90vh;
          position: relative;
        }
        .bha-image {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          display: block;
        }

        @media (min-width: 1024px) {
          .bha-grid {
            grid-template-columns: 1fr 1fr;
          }
          .bha-image-col {
            display: flex;
          }
        }
      `}</style>
    </div>
  );
}
