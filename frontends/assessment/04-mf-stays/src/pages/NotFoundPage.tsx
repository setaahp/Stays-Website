import { Link } from 'react-router-dom';
import { SabatMark } from '../components/SabatLogo';

/** Route-level 404 — unknown paths are not shown as vague “coming soon” placeholders. */
export function NotFoundPage() {
  return (
    <div className="not-found-page" dir="rtl">
      <div className="not-found-page__inner">
        <Link to="/" className="not-found-page__brand" aria-label="ساباط — صفحه اصلی">
          <SabatMark size={40} />
        </Link>
        <p className="not-found-page__code" aria-hidden>
          404
        </p>
        <h1 className="not-found-page__title">صفحه پیدا نشد</h1>
        <p className="not-found-page__lead muted">
          آدرسی که وارد کردید وجود ندارد یا جابه‌جا شده است.
        </p>
        <div className="not-found-page__actions">
          <Link to="/" className="btn btn-primary">
            بازگشت به خانه
          </Link>
          <Link to="/help" className="btn btn-outline">
            راهنما
          </Link>
        </div>
      </div>
    </div>
  );
}
