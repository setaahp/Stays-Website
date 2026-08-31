import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSaveAndExit, useWizardPublish } from '../components/becomeHost';
import { resolveExperienceLocationDisplay } from '../components/becomeHost/wizardLocation';
import { BookOpen, ChevronLeft, ClipboardList, Image as ImageIcon, MapPin } from 'lucide-react';

type Activity = { title?: string; photoUrl?: string };
type ReviewRow = {
  id: string;
  label: string;
  summary: string;
  path: string;
  thumb: 'avatar' | 'location' | 'photos' | 'itinerary' | 'pricing' | 'details';
};

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function formatToman(amount: number): string {
  return toPersianDigits(amount.toLocaleString('en-US'));
}

function getHostName(): string {
  try {
    const raw = sessionStorage.getItem('exp_host_name') || sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim();
  } catch {
    /* ignore */
  }
  return 'میزبان';
}

function getAvatarLetter(name: string): string {
  return name.charAt(0) || 'م';
}

function getLocationAddress(): string {
  return resolveExperienceLocationDisplay();
}

function getPhotosSummary(): string {
  try {
    const raw = sessionStorage.getItem('exp_photos');
    if (raw) {
      const photos = JSON.parse(raw) as Array<{ url?: string }>;
      const count = Array.isArray(photos) ? photos.filter(p => Boolean(p?.url?.trim())).length : 0;
      return `${toPersianDigits(count)} عکس`;
    }
    const countRaw = sessionStorage.getItem('exp_photos_count');
    const count = countRaw ? Number(countRaw) : 0;
    if (Number.isFinite(count) && count > 0) {
      return `${toPersianDigits(count)} عکس`;
    }
  } catch {
    /* ignore */
  }
  return '۰ عکس';
}

function getItinerarySummary(): string {
  try {
    const raw = sessionStorage.getItem('exp_agenda');
    if (raw) {
      const parsed = JSON.parse(raw) as { activities?: Activity[] };
      const items = parsed.activities ?? [];
      if (!items.length) return '۰ فعالیت';
      if (items.length === 1 && items[0].title?.trim()) return items[0].title.trim();
      return `${toPersianDigits(items.length)} فعالیت`;
    }
  } catch {
    /* ignore */
  }
  return '۰ فعالیت';
}

function getPricingSummary(): string {
  try {
    const raw = sessionStorage.getItem('exp_pricing');
    if (raw) {
      const parsed = JSON.parse(raw) as { pricePerGuest?: number };
      if (typeof parsed.pricePerGuest === 'number' && parsed.pricePerGuest > 0) {
        return `${formatToman(parsed.pricePerGuest)} تومان / نفر`;
      }
    }
  } catch {
    /* ignore */
  }
  return '۰ تومان / نفر';
}

function getDetailsSummary(): string {
  const parts: string[] = [];
  try {
    const raw = sessionStorage.getItem('exp_included_items');
    if (raw) {
      const items = JSON.parse(raw) as string[];
      if (Array.isArray(items) && items.length > 0) {
        parts.push(`${toPersianDigits(items.length)} مورد شامل`);
      }
    }
  } catch {
    /* ignore */
  }
  try {
    const raw = sessionStorage.getItem('exp_discounts');
    if (raw) {
      const percents = JSON.parse(raw) as Record<string, number>;
      const count = Object.values(percents).filter(v => Number(v) > 0).length;
      if (count > 0) parts.push(`${toPersianDigits(count)} تخفیف`);
    }
  } catch {
    /* ignore */
  }
  return parts.length ? parts.join(' · ') : 'هیچ‌کدام';
}

function getExperienceTitle(): string {
  try {
    const raw = sessionStorage.getItem('exp_listing_title');
    if (raw) {
      const parsed = JSON.parse(raw) as { title?: string };
      if (parsed.title?.trim()) return parsed.title.trim();
    }
  } catch {
    /* ignore */
  }
  return 'عنوان تجربه شما';
}

function AirbnbOutlineLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <path
        d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function RowThumb({ kind, letter }: { kind: ReviewRow['thumb']; letter: string }) {
  if (kind === 'avatar') {
    return (
      <span className="exp-rv-thumb exp-rv-thumb--avatar" aria-hidden>
        {letter}
      </span>
    );
  }
  const Icon =
    kind === 'location'
      ? MapPin
      : kind === 'photos'
        ? ImageIcon
        : kind === 'itinerary'
          ? BookOpen
          : kind === 'pricing'
            ? ClipboardList
            : ClipboardList;
  return (
    <span className="exp-rv-thumb exp-rv-thumb--icon" aria-hidden>
      <Icon size={22} color="#717171" strokeWidth={1.8} />
    </span>
  );
}

export function ExperienceReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'review' });
  const { requestPublish, publishing } = useWizardPublish('experience');
  const hostName = useMemo(() => getHostName(), []);
  const [avatarLetter] = useState(() => getAvatarLetter(hostName));

  const locationAddress = useMemo(() => getLocationAddress(), []);
  const experienceTitle = useMemo(() => getExperienceTitle(), []);

  const rows = useMemo<ReviewRow[]>(
    () => [
      {
        id: 'about',
        label: 'درباره شما',
        summary: 'مدارک شما',
        path: `/experiences/become-a-host/${id}/host-qualifications`,
        thumb: 'avatar',
      },
      {
        id: 'location',
        label: 'مکان',
        summary: locationAddress,
        path: `/experiences/become-a-host/${id}/location-step2`,
        thumb: 'location',
      },
      {
        id: 'photos',
        label: 'عکس‌ها',
        summary: getPhotosSummary(),
        path: `/experiences/become-a-host/${id}/agenda`,
        thumb: 'photos',
      },
      {
        id: 'itinerary',
        label: 'برنامه سفر',
        summary: getItinerarySummary(),
        path: `/experiences/become-a-host/${id}/agenda`,
        thumb: 'itinerary',
      },
      {
        id: 'pricing',
        label: 'قیمت‌گذاری',
        summary: getPricingSummary(),
        path: `/experiences/become-a-host/${id}/pricing`,
        thumb: 'pricing',
      },
      {
        id: 'details',
        label: 'جزئیات',
        summary: getDetailsSummary(),
        path: `/experiences/become-a-host/${id}/included-items`,
        thumb: 'details',
      },
    ],
    [id, locationAddress],
  );

  function handlePublish() {
    requestPublish(() => {
      sessionStorage.setItem('exp_publish_requested', new Date().toISOString());
    });
  }

  return (
    <div dir="rtl" className="exp-rv-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <header className="exp-rv-header">
        <a href="/" className="exp-rv-logo" aria-label="صفحه اصلی">
          <AirbnbOutlineLogo />
        </a>
        <button type="button" className="exp-rv-save-exit" onClick={saveAndExit}>
          ذخیره و خروج
        </button>
      </header>

      <main className="exp-rv-main">
        <section className="exp-rv-copy">
          <h1 className="exp-rv-title">آگهی خود را منتشر کنید</h1>
          <p className="exp-rv-subtitle">
            اگر آگهی شما با الزامات ما مطابقت داشته باشد، به شما اطلاع می‌دهیم. یک هفته بعد منتشر خواهد شد.
          </p>

          <div className="exp-rv-rows">
            {rows.map(row => (
              <button key={row.id} type="button" className="exp-rv-row" onClick={() => navigate(row.path)}>
                <span className="exp-rv-row-main">
                  <RowThumb kind={row.thumb} letter={avatarLetter} />
                  <span className="exp-rv-row-text">
                    <strong>{row.label}</strong>
                    <span>{row.summary}</span>
                  </span>
                </span>
                <ChevronLeft
                  size={20}
                  color="#717171"
                  strokeWidth={2}
                  style={{ transform: 'scaleX(-1)', flexShrink: 0 }}
                  aria-hidden
                />
              </button>
            ))}
          </div>
        </section>

        <aside className="exp-rv-preview-col">
          <div className="exp-rv-preview-card">
            <div className="exp-rv-browser">
              <div className="exp-rv-browser-bar">
                <span />
                <span />
                <span />
              </div>
              <div className="exp-rv-browser-body">
                <div className="exp-rv-browser-lines">
                  <span className="exp-rv-line exp-rv-line--wide" />
                  <span className="exp-rv-line" />
                  <span className="exp-rv-line exp-rv-line--short" />
                </div>
                <span className="exp-rv-browser-btn" />
              </div>
            </div>
            <div className="exp-rv-preview-avatar" aria-hidden>
              {avatarLetter}
            </div>
            <h2 className="exp-rv-preview-title">{experienceTitle}</h2>
          </div>
        </aside>
      </main>

      <footer className="exp-rv-footer">
        <p className="exp-rv-legal">
          با درخواست انتشار، شما با{' '}
          <button type="button" className="exp-rv-legal-link">
            شرایط تجربه‌ها
          </button>{' '}
          موافقت می‌کنید و تایید می‌کنید که تمام جزئیات دقیق هستند، از جمله هرگونه محتوای پیشنهادی.
        </p>
        <button
          type="button"
          className="exp-rv-publish"
          onClick={handlePublish}
          disabled={publishing}
          aria-busy={publishing}
        >
          {publishing ? 'در حال ارسال…' : 'درخواست انتشار'}
        </button>
      </footer>

      <style>{`
        .exp-rv-root {
          min-height: 100vh; background: #000000; color: #ffffff;
          display: flex; flex-direction: column;
        }
        .exp-rv-header {
          display: flex; align-items: center; justify-content: space-between;
          padding: 24px 40px; flex-shrink: 0;
        }
        .exp-rv-logo { display: flex; align-items: center; text-decoration: none; }
        .exp-rv-save-exit {
          border: none; background: #ffffff; color: #000000; border-radius: 9999px;
          padding: 10px 24px; font-weight: 600; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-rv-save-exit:hover { opacity: 0.92; }
        .exp-rv-main {
          flex: 1; max-width: 1300px; width: 100%; margin: 0 auto; padding: 40px;
          display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: start; padding-bottom: 120px;
        }
        .exp-rv-copy { min-width: 0; }
        .exp-rv-title {
          margin: 0 0 16px; font-size: 48px; font-weight: 800; color: #ffffff; line-height: 1.15;
        }
        .exp-rv-subtitle {
          margin: 0 0 40px; font-size: 17px; color: #b0b0b0; line-height: 1.6; max-width: 560px;
        }
        .exp-rv-rows { display: flex; flex-direction: column; }
        .exp-rv-row {
          width: 100%; border: none; background: transparent; border-bottom: 1px solid #2a2a2a;
          padding: 20px 0; display: flex; align-items: center; justify-content: space-between; gap: 16px;
          cursor: pointer; text-align: right; font-family: inherit; color: inherit; transition: background 0.15s ease;
        }
        .exp-rv-row:hover { background: #111111; }
        .exp-rv-row-main { display: flex; align-items: center; gap: 16px; min-width: 0; }
        .exp-rv-thumb {
          width: 48px; height: 48px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
        }
        .exp-rv-thumb--avatar {
          border-radius: 9999px; background: #dcf5e3; color: #222222; font-size: 20px; font-weight: 800;
        }
        .exp-rv-thumb--icon {
          border-radius: 12px; background: #1a1a1a; border: 1px solid #2a2a2a;
        }
        .exp-rv-row-text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        .exp-rv-row-text strong { font-size: 18px; font-weight: 700; color: #ffffff; }
        .exp-rv-row-text span {
          font-size: 15px; color: #b0b0b0; line-height: 1.45; overflow: hidden; text-overflow: ellipsis;
        }
        .exp-rv-preview-col {
          display: flex; justify-content: center; align-items: center; min-height: 100%; padding-top: 24px;
        }
        .exp-rv-preview-card {
          width: 100%; max-width: 380px; background: #ffffff; border-radius: 20px; padding: 24px;
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45); text-align: center;
        }
        .exp-rv-browser {
          border-radius: 16px; overflow: hidden; background: #f0f0f0; border: 1px solid #e8e8e8;
        }
        .exp-rv-browser-bar {
          display: flex; gap: 6px; padding: 10px 12px; background: #e6e6e6;
        }
        .exp-rv-browser-bar span {
          width: 8px; height: 8px; border-radius: 9999px; background: #d0d0d0;
        }
        .exp-rv-browser-body {
          padding: 20px 16px 24px; display: flex; flex-direction: column; align-items: flex-start; gap: 16px;
        }
        .exp-rv-browser-lines { display: flex; flex-direction: column; gap: 8px; width: 100%; }
        .exp-rv-line {
          display: block; height: 8px; border-radius: 9999px; background: #dddddd; width: 72%;
        }
        .exp-rv-line--wide { width: 88%; }
        .exp-rv-line--short { width: 48%; }
        .exp-rv-browser-btn { width: 72px; height: 28px; border-radius: 8px; background: #428bff; }
        .exp-rv-preview-avatar {
          width: 56px; height: 56px; border-radius: 9999px; background: #dcf5e3; color: #222222;
          font-size: 22px; font-weight: 800; display: flex; align-items: center; justify-content: center;
          margin: -28px auto 0; position: relative; z-index: 1; border: 3px solid #ffffff;
        }
        .exp-rv-preview-title {
          margin: 16px 0 0; font-size: 24px; font-weight: 800; color: #222222; line-height: 1.3;
        }
        .exp-rv-footer {
          position: fixed; left: 0; right: 0; bottom: 0; z-index: 10; background: #000000;
          border-top: 1px solid #2a2a2a; padding: 20px 40px;
          display: flex; align-items: center; justify-content: space-between; gap: 24px;
        }
        .exp-rv-legal {
          margin: 0; font-size: 13px; color: #b0b0b0; line-height: 1.5; max-width: 600px;
        }
        .exp-rv-legal-link {
          border: none; background: none; padding: 0; font: inherit; font-weight: 700;
          color: #ffffff; text-decoration: underline; cursor: pointer;
        }
        .exp-rv-publish {
          border: none; background: #ff385c; color: #ffffff; border-radius: 9999px;
          padding: 16px 32px; font-weight: 700; font-size: 16px; cursor: pointer; font-family: inherit;
          flex-shrink: 0; box-shadow: 0 8px 24px rgba(255, 56, 92, 0.35);
          transition: background 0.15s ease, box-shadow 0.15s ease;
        }
        .exp-rv-publish:hover:not(:disabled) {
          background: #e31c5f; box-shadow: 0 10px 28px rgba(255, 56, 92, 0.45);
        }
        .exp-rv-publish:disabled { opacity: 0.7; cursor: not-allowed; }
        @media (max-width: 960px) {
          .exp-rv-main { grid-template-columns: 1fr; padding: 24px 20px 120px; }
          .exp-rv-title { font-size: 34px; }
          .exp-rv-preview-col { order: -1; }
          .exp-rv-footer { flex-direction: column; align-items: stretch; padding: 16px 20px; }
          .exp-rv-publish { width: 100%; }
        }
      `}</style>
    </div>
  );
}
