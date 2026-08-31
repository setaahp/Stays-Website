import { useSaveAndExit, useWizardPublish } from '../components/becomeHost';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import iranRegions from '../data/iran-cities.json';
import { readFlowLocation, readSessionJson, resolveWizardProvinceCity } from '../components/becomeHost/wizardLocation';

type Region = { province: string; cities: string[] };

const REGIONS = iranRegions as Region[];
const PROVINCES = [...new Set(REGIONS.map(region => region.province))];

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function digitsOnly(value: string): string {
  return toLatinDigits(value).replace(/\D/g, '');
}

function formatCardNumber(value: string): string {
  const digits = digitsOnly(value).slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function formatSheba(value: string): string {
  const raw = toLatinDigits(value).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const digits = raw.startsWith('IR') ? raw.slice(2) : raw;
  return `IR${digitsOnly(digits).slice(0, 24)}`;
}

function FieldGroup({ children }: { children: React.ReactNode }) {
  return (
    <div className="kyc-field-group">
      {children}
    </div>
  );
}

function GroupField({
  label,
  children,
  withDivider = true,
}: {
  label: string;
  children: React.ReactNode;
  withDivider?: boolean;
}) {
  return (
    <div className={`kyc-group-field${withDivider ? ' kyc-group-field--divider' : ''}`}>
      <label className="kyc-field-label">{label}</label>
      {children}
    </div>
  );
}

function loadInitialKycAddress() {
  const detail = readSessionJson<{ street?: string }>('bh_address_detail');
  const { city, province } = resolveWizardProvinceCity({ flow: 'stay' });
  return {
    province,
    city,
    streetAddress: detail?.street?.trim() ?? '',
  };
}

export function KnowYourCustomerPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'know-your-customer' });
  const { requestPublish, publishing } = useWizardPublish('stay');
  const navigate = useNavigate();

  const [initialKyc] = useState(() => loadInitialKycAddress());
  const [nationalId, setNationalId] = useState('');
  const [province, setProvince] = useState(initialKyc.province);
  const [city, setCity] = useState(initialKyc.city);
  const [streetAddress, setStreetAddress] = useState(initialKyc.streetAddress);
  const [unit, setUnit] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [sheba, setSheba] = useState('IR');
  const [accountHolder, setAccountHolder] = useState('');

  const cities = useMemo(
    () => REGIONS.find(region => region.province === province)?.cities ?? [],
    [province],
  );

  const canPublish =
    digitsOnly(nationalId).length === 10 &&
    province.trim().length > 0 &&
    city.trim().length > 0 &&
    streetAddress.trim().length > 0 &&
    digitsOnly(postalCode).length === 10 &&
    digitsOnly(cardNumber).length === 16 &&
    sheba.length === 26 &&
    accountHolder.trim().length > 0;

  function handleProvinceChange(nextProvince: string) {
    setProvince(nextProvince);
    const nextCities = REGIONS.find(region => region.province === nextProvince)?.cities ?? [];
    setCity(nextCities[0] ?? '');
  }

  function handlePublish() {
    if (!canPublish || publishing) return;

    const payload = {
      nationalId: digitsOnly(nationalId),
      province,
      city,
      streetAddress: streetAddress.trim(),
      unit: unit.trim(),
      postalCode: digitsOnly(postalCode),
      cardNumber: digitsOnly(cardNumber),
      sheba,
      accountHolder: accountHolder.trim(),
    };

    requestPublish(() => {
      sessionStorage.setItem('bh_kyc', JSON.stringify(payload));
      sessionStorage.setItem('bh_publish_requested', new Date().toISOString());
    });
  }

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
          <button type="button" className="kyc-pill-btn">سوالی دارید؟</button>
          <button type="button" className="kyc-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '40px 40px 160px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 32, fontWeight: 700, color: '#222222', margin: '0 0 12px', lineHeight: 1.25 }}>
          چند جزئیات نهایی را وارد کنید
        </h1>
        <p style={{ fontSize: 16, color: '#717171', lineHeight: 1.6, margin: '0 0 32px' }}>
          این اطلاعات برای انطباق با مقررات مالی و جلوگیری از تقلب الزامی است.
        </p>

        <section>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#222222', margin: '0 0 8px' }}>
                کد ملی شما چیست؟
              </h2>
              <p style={{ fontSize: 14, color: '#717171', margin: '0 0 16px' }}>
                این اطلاعات با مهمانان به اشتراک گذاشته نمی‌شود.
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={nationalId}
                onChange={e => setNationalId(digitsOnly(e.target.value).slice(0, 10))}
                placeholder="کد ملی (۱۰ رقم)"
                className="kyc-input"
                aria-label="کد ملی"
              />
            </section>

            <section style={{ marginTop: 40 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#222222', margin: '0 0 8px' }}>
                آدرس محل سکونت شما چیست؟
              </h2>
              <p style={{ fontSize: 14, color: '#717171', margin: '0 0 16px' }}>
                مهمانان این اطلاعات را نخواهند دید.
              </p>
              <FieldGroup>
                <GroupField label="استان">
                  <select
                    value={province}
                    onChange={e => handleProvinceChange(e.target.value)}
                    className="kyc-select"
                    aria-label="استان"
                  >
                    {PROVINCES.map(item => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </GroupField>
                <GroupField label="شهر">
                  <select
                    value={city || cities[0] || ''}
                    onChange={e => setCity(e.target.value)}
                    className="kyc-select"
                    aria-label="شهر"
                  >
                    {cities.map(item => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </GroupField>
                <GroupField label="آدرس (خیابان، کوچه، پلاک)">
                  <input
                    type="text"
                    value={streetAddress}
                    onChange={e => setStreetAddress(e.target.value)}
                    className="kyc-inline-input"
                    aria-label="آدرس"
                  />
                </GroupField>
                <GroupField label="واحد (اختیاری)">
                  <input
                    type="text"
                    value={unit}
                    onChange={e => setUnit(e.target.value)}
                    className="kyc-inline-input"
                    aria-label="واحد"
                  />
                </GroupField>
                <GroupField label="کد پستی" withDivider={false}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={postalCode}
                    onChange={e => setPostalCode(digitsOnly(e.target.value).slice(0, 10))}
                    className="kyc-inline-input"
                    aria-label="کد پستی"
                  />
                </GroupField>
              </FieldGroup>
            </section>

            <section style={{ marginTop: 40 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#222222', margin: '0 0 8px' }}>
                اطلاعات بانکی برای دریافت وجه
              </h2>
              <p style={{ fontSize: 14, color: '#717171', margin: '0 0 16px' }}>
                برای واریز درآمد حاصل از رزروها استفاده می‌شود.
              </p>
              <FieldGroup>
                <GroupField label="شماره کارت بانکی">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatCardNumber(cardNumber)}
                    onChange={e => setCardNumber(digitsOnly(e.target.value).slice(0, 16))}
                    placeholder="•••• •••• •••• ••••"
                    className="kyc-inline-input kyc-inline-input--ltr"
                    aria-label="شماره کارت بانکی"
                  />
                </GroupField>
                <GroupField label="شماره شبا">
                  <input
                    type="text"
                    value={sheba}
                    onChange={e => setSheba(formatSheba(e.target.value))}
                    placeholder="IR"
                    className="kyc-inline-input kyc-inline-input--ltr"
                    aria-label="شماره شبا"
                  />
                </GroupField>
                <GroupField label="نام صاحب حساب" withDivider={false}>
                  <input
                    type="text"
                    value={accountHolder}
                    onChange={e => setAccountHolder(e.target.value)}
                    className="kyc-inline-input"
                    aria-label="نام صاحب حساب"
                  />
                </GroupField>
              </FieldGroup>
              <p style={{ fontSize: 13, color: '#717171', margin: '12px 0 0', lineHeight: 1.6 }}>
                پرداخت‌ها از طریق درگاه پرداخت ایرانی (زرین‌پال) انجام می‌شود.
              </p>
            </section>
      </main>

      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF' }}>
          <div style={{ display: 'flex', gap: 3, height: 4 }}>
            <div style={{ flex: 1, backgroundColor: '#222222' }} />
            <div style={{ flex: 1, backgroundColor: '#222222' }} />
            <div style={{ flex: 1, backgroundColor: '#222222' }} />
          </div>
          <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => navigate(`/become-a-host/${id}/legal`)}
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
            <button
              type="button"
              disabled={!canPublish || publishing}
              onClick={handlePublish}
              aria-busy={publishing}
              style={{
                backgroundColor: canPublish && !publishing ? '#222222' : '#EBEBEB',
                color: canPublish && !publishing ? '#FFFFFF' : '#B0B0B0',
                border: 'none',
                borderRadius: 12,
                padding: '14px 32px',
                fontSize: 16,
                fontWeight: 600,
                cursor: canPublish && !publishing ? 'pointer' : 'not-allowed',
                fontFamily: 'inherit',
                transition: 'background-color .15s',
              }}
              onMouseEnter={e => { if (canPublish && !publishing) e.currentTarget.style.backgroundColor = '#333333'; }}
              onMouseLeave={e => { if (canPublish && !publishing) e.currentTarget.style.backgroundColor = '#222222'; }}
            >
              {publishing ? 'در حال ارسال…' : 'انتشار آگهی'}
            </button>
          </div>
        </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .kyc-pill-btn {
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
        .kyc-pill-btn:hover { background-color: #F7F7F7; }
        .kyc-input {
          width: 100%;
          border: 1px solid #DDDDDD;
          border-radius: 12px;
          padding: 16px 20px;
          font-size: 16px;
          color: #222222;
          font-family: inherit;
          outline: none;
          box-sizing: border-box;
        }
        .kyc-input:focus { border-color: #222222; }
        .kyc-field-group {
          border: 1px solid #DDDDDD;
          border-radius: 12px;
          overflow: hidden;
          background: #FFFFFF;
        }
        .kyc-group-field {
          padding: 16px 20px;
        }
        .kyc-group-field--divider {
          border-bottom: 1px solid #EBEBEB;
        }
        .kyc-field-label {
          display: block;
          font-size: 13px;
          color: #717171;
          margin-bottom: 6px;
        }
        .kyc-select,
        .kyc-inline-input {
          width: 100%;
          border: none;
          background: transparent;
          font-size: 16px;
          color: #222222;
          font-family: inherit;
          outline: none;
          padding: 0;
        }
        .kyc-inline-input--ltr {
          direction: ltr;
          text-align: left;
        }
      `}</style>
    </div>
  );
}
