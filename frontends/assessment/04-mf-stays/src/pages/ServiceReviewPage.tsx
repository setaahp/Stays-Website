import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSaveAndExit, useWizardPublish } from '../components/becomeHost';
import { resolveServiceLocationDisplay } from '../components/becomeHost/wizardLocation';
import {
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  List,
  MapPin,
  ScrollText,
} from 'lucide-react';


type StoredOffering = { title: string };

type ReviewRow = {
  id: string;
  label: string;
  summary: string;
  path: string;
  thumb: 'avatar' | 'location' | 'photos' | 'offerings' | 'details' | 'service';
};

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function getHostName(): string {
  try {
    const raw = sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim();
  } catch {
    /* ignore */
  }
  return 'میزبان';
}

function getAvatarLetter(name: string): string {
  return name.charAt(0) || 'س';
}

function getLocationAddress(): string {
  return resolveServiceLocationDisplay();
}

function getPhotosSummary(): string {
  try {
    const raw = sessionStorage.getItem('svc_photos_count');
    const count = raw ? Number(raw) : 0;
    return `${toPersianDigits(count || 0)} عکس`;
  } catch {
    return '۰ عکس';
  }
}

function getOfferingsSummary(): string {
  try {
    const raw = sessionStorage.getItem('svc_offerings');
    if (!raw) return '۰ پیشنهاد';
    const items = JSON.parse(raw) as StoredOffering[];
    if (!items.length) return '۰ پیشنهاد';
    if (items.length === 1) return items[0].title || '۱ پیشنهاد';
    if (items.length === 2) {
      const titles = items.map(o => o.title).filter(Boolean);
      if (titles.length === 2) return titles.join('، ');
    }
    return `${toPersianDigits(items.length)} پیشنهاد`;
  } catch {
    return '۰ پیشنهاد';
  }
}

function getDetailsSummary(): string {
  const parts: string[] = [];
  try {
    const raw = sessionStorage.getItem('svc_availability');
    if (raw) {
      const entries = JSON.parse(raw) as unknown[];
      if (Array.isArray(entries) && entries.length > 0) parts.push('ساعات کاری');
    }
  } catch {
    /* ignore */
  }
  try {
    const raw = sessionStorage.getItem('svc_discounts');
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

function getServiceTitle(): string {
  try {
    const raw = sessionStorage.getItem('svc_listing_title');
    if (raw) {
      const parsed = JSON.parse(raw) as { title?: string };
      if (parsed.title?.trim()) return parsed.title.trim();
    }
  } catch {
    /* ignore */
  }
  return 'عنوان سرویس شما';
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
      <span className="svc-rv-thumb svc-rv-thumb--avatar" aria-hidden>
        {letter}
      </span>
    );
  }

  const Icon =
    kind === 'location'
      ? MapPin
      : kind === 'photos'
        ? ImageIcon
        : kind === 'offerings'
          ? List
          : kind === 'details'
            ? ClipboardList
            : ScrollText;

  return (
    <span className="svc-rv-thumb svc-rv-thumb--icon" aria-hidden>
      <Icon size={22} color="#717171" strokeWidth={1.8} />
    </span>
  );
}

export function ServiceReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'review' });
  const { requestPublish, publishing } = useWizardPublish('service');
  const hostName = useMemo(() => getHostName(), []);
  const [avatarLetter] = useState(() => getAvatarLetter(hostName));

  const locationAddress = useMemo(() => getLocationAddress(), []);
  const serviceTitle = useMemo(() => getServiceTitle(), []);

  const rows = useMemo<ReviewRow[]>(
    () => [
      {
        id: 'about',
        label: 'درباره شما',
        summary: 'مدارک شما',
        path: `/services/become-a-host/${id}/host-qualifications`,
        thumb: 'avatar',
      },
      {
        id: 'location',
        label: 'مکان',
        summary: `در محدوده ۱ ساعت از ${locationAddress}`,
        path: `/services/become-a-host/${id}/location-step2`,
        thumb: 'location',
      },
      {
        id: 'photos',
        label: 'عکس‌ها',
        summary: getPhotosSummary(),
        path: `/services/become-a-host/${id}/photos`,
        thumb: 'photos',
      },
      {
        id: 'offerings',
        label: 'پیشنهادها',
        summary: getOfferingsSummary(),
        path: `/services/become-a-host/${id}/offerings`,
        thumb: 'offerings',
      },
      {
        id: 'details',
        label: 'جزئیات',
        summary: getDetailsSummary(),
        path: `/services/become-a-host/${id}/availability`,
        thumb: 'details',
      },
      {
        id: 'service',
        label: 'سرویس',
        summary: serviceTitle,
        path: `/services/become-a-host/${id}/description`,
        thumb: 'service',
      },
    ],
    [id, locationAddress, serviceTitle],
  );

  function handlePublish() {
    requestPublish(() => {
      sessionStorage.setItem('svc_publish_requested', new Date().toISOString());
    });
  }

  return (
    <div dir="rtl" className="svc-rv-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <header className="svc-rv-header">
        <a href="/" className="svc-rv-logo" aria-label="صفحه اصلی">
          <AirbnbOutlineLogo />
        </a>
        <button type="button" className="svc-rv-save-exit" onClick={saveAndExit}>
          ذخیره و خروج
        </button>
      </header>

      <main className="svc-rv-main">
        <section className="svc-rv-copy">
          <h1 className="svc-rv-title">آگهی خود را منتشر کنید</h1>
          <p className="svc-rv-subtitle">
            اگر آگهی شما با الزامات ما مطابقت داشته باشد، به شما اطلاع می‌دهیم. یک هفته بعد منتشر خواهد شد.
          </p>

          <div className="svc-rv-rows">
            {rows.map(row => (
              <button
                key={row.id}
                type="button"
                className="svc-rv-row"
                onClick={() => navigate(row.path)}
              >
                <span className="svc-rv-row-main">
                  <RowThumb kind={row.thumb} letter={avatarLetter} />
                  <span className="svc-rv-row-text">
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

        <aside className="svc-rv-preview-col">
          <div className="svc-rv-preview-card">
            <div className="svc-rv-browser">
              <div className="svc-rv-browser-bar">
                <span />
                <span />
                <span />
              </div>
              <div className="svc-rv-browser-body">
                <div className="svc-rv-browser-lines">
                  <span className="svc-rv-line svc-rv-line--wide" />
                  <span className="svc-rv-line" />
                  <span className="svc-rv-line svc-rv-line--short" />
                </div>
                <span className="svc-rv-browser-btn" />
              </div>
            </div>
            <div className="svc-rv-preview-avatar" aria-hidden>
              {avatarLetter}
            </div>
            <h2 className="svc-rv-preview-title">{serviceTitle}</h2>
          </div>
        </aside>
      </main>

      <footer className="svc-rv-footer">
        <p className="svc-rv-legal">
          با درخواست انتشار، شما با{' '}
          <button type="button" className="svc-rv-legal-link">
            شرایط خدمات
          </button>{' '}
          موافقت می‌کنید و تایید می‌کنید که تمام جزئیات دقیق هستند، از جمله هرگونه محتوای پیشنهادی.
        </p>
        <button
          type="button"
          className="svc-rv-publish"
          onClick={handlePublish}
          disabled={publishing}
          aria-busy={publishing}
        >
          {publishing ? 'در حال ارسال…' : 'درخواست انتشار'}
        </button>
      </footer>

      <style>{`
        .svc-rv-root {
          min-height: 100vh;
          background: #000000;
          color: #ffffff;
          display: flex;
          flex-direction: column;
        }

        .svc-rv-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 24px 40px;
          flex-shrink: 0;
        }

        .svc-rv-logo {
          display: flex;
          align-items: center;
          text-decoration: none;
        }

        .svc-rv-save-exit {
          border: none;
          background: #ffffff;
          color: #000000;
          border-radius: 9999px;
          padding: 10px 24px;
          font-weight: 600;
          font-size: 14px;
          cursor: pointer;
          font-family: inherit;
        }

        .svc-rv-save-exit:hover {
          opacity: 0.92;
        }

        .svc-rv-main {
          flex: 1;
          max-width: 1300px;
          width: 100%;
          margin: 0 auto;
          padding: 40px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 48px;
          align-items: start;
          padding-bottom: 120px;
        }

        .svc-rv-copy {
          min-width: 0;
        }

        .svc-rv-title {
          margin: 0 0 16px;
          font-size: 48px;
          font-weight: 800;
          color: #ffffff;
          line-height: 1.15;
        }

        .svc-rv-subtitle {
          margin: 0 0 40px;
          font-size: 17px;
          color: #b0b0b0;
          line-height: 1.6;
          max-width: 560px;
        }

        .svc-rv-rows {
          display: flex;
          flex-direction: column;
        }

        .svc-rv-row {
          width: 100%;
          border: none;
          background: transparent;
          border-bottom: 1px solid #2a2a2a;
          padding: 20px 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          cursor: pointer;
          text-align: right;
          font-family: inherit;
          color: inherit;
          transition: background 0.15s ease;
        }

        .svc-rv-row:hover {
          background: #111111;
        }

        .svc-rv-row-main {
          display: flex;
          align-items: center;
          gap: 16px;
          min-width: 0;
        }

        .svc-rv-thumb {
          width: 48px;
          height: 48px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .svc-rv-thumb--avatar {
          border-radius: 9999px;
          background: #dcf5e3;
          color: #222222;
          font-size: 20px;
          font-weight: 800;
        }

        .svc-rv-thumb--icon {
          border-radius: 12px;
          background: #1a1a1a;
          border: 1px solid #2a2a2a;
        }

        .svc-rv-row-text {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .svc-rv-row-text strong {
          font-size: 18px;
          font-weight: 700;
          color: #ffffff;
        }

        .svc-rv-row-text span {
          font-size: 15px;
          color: #b0b0b0;
          line-height: 1.45;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .svc-rv-preview-col {
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 100%;
          padding-top: 24px;
        }

        .svc-rv-preview-card {
          width: 100%;
          max-width: 380px;
          background: #ffffff;
          border-radius: 20px;
          padding: 24px;
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
          text-align: center;
        }

        .svc-rv-browser {
          border-radius: 16px;
          overflow: hidden;
          background: #f0f0f0;
          border: 1px solid #e8e8e8;
        }

        .svc-rv-browser-bar {
          display: flex;
          gap: 6px;
          padding: 10px 12px;
          background: #e6e6e6;
        }

        .svc-rv-browser-bar span {
          width: 8px;
          height: 8px;
          border-radius: 9999px;
          background: #d0d0d0;
        }

        .svc-rv-browser-body {
          padding: 20px 16px 24px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 16px;
        }

        .svc-rv-browser-lines {
          display: flex;
          flex-direction: column;
          gap: 8px;
          width: 100%;
        }

        .svc-rv-line {
          display: block;
          height: 8px;
          border-radius: 9999px;
          background: #dddddd;
          width: 72%;
        }

        .svc-rv-line--wide {
          width: 88%;
        }

        .svc-rv-line--short {
          width: 48%;
        }

        .svc-rv-browser-btn {
          width: 72px;
          height: 28px;
          border-radius: 8px;
          background: #428bff;
        }

        .svc-rv-preview-avatar {
          width: 56px;
          height: 56px;
          border-radius: 9999px;
          background: #dcf5e3;
          color: #222222;
          font-size: 22px;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: -28px auto 0;
          position: relative;
          z-index: 1;
          border: 3px solid #ffffff;
        }

        .svc-rv-preview-title {
          margin: 16px 0 0;
          font-size: 24px;
          font-weight: 800;
          color: #222222;
          line-height: 1.3;
        }

        .svc-rv-footer {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 10;
          background: #000000;
          border-top: 1px solid #2a2a2a;
          padding: 20px 40px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
        }

        .svc-rv-legal {
          margin: 0;
          font-size: 13px;
          color: #b0b0b0;
          line-height: 1.5;
          max-width: 600px;
        }

        .svc-rv-legal-link {
          border: none;
          background: none;
          padding: 0;
          font: inherit;
          font-weight: 700;
          color: #ffffff;
          text-decoration: underline;
          cursor: pointer;
        }

        .svc-rv-publish {
          border: none;
          background: #ff385c;
          color: #ffffff;
          border-radius: 9999px;
          padding: 16px 32px;
          font-weight: 700;
          font-size: 16px;
          cursor: pointer;
          font-family: inherit;
          flex-shrink: 0;
          box-shadow: 0 8px 24px rgba(255, 56, 92, 0.35);
          transition: background 0.15s ease, box-shadow 0.15s ease;
        }

        .svc-rv-publish:hover:not(:disabled) {
          background: #e31c5f;
          box-shadow: 0 10px 28px rgba(255, 56, 92, 0.45);
        }

        .svc-rv-publish:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        @media (max-width: 960px) {
          .svc-rv-main {
            grid-template-columns: 1fr;
            padding: 24px 20px 120px;
          }

          .svc-rv-title {
            font-size: 34px;
          }

          .svc-rv-preview-col {
            order: -1;
          }

          .svc-rv-footer {
            flex-direction: column;
            align-items: stretch;
            padding: 16px 20px;
          }

          .svc-rv-publish {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
}
