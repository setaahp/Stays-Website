import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DashCollapsible } from '../components/DashCollapsible';
import { usePersistedOpen } from '../hooks/usePersistedOpen';

const DEMO_GUIDE_OPEN_KEY = 'stays.login.demoGuideOpen';

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [loginId, setLoginId] = useState('demo_guest');
  const [password, setPassword] = useState('stays-demo');
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, toggleGuide] = usePersistedOpen(DEMO_GUIDE_OPEN_KEY, false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(loginId, password);
      nav('/');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ورود انجام نشد؛ دوباره تلاش کن.');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-stack">
        <div className="auth-card">
          <h1>خوش آمدی</h1>
          <p className="muted">با ایمیل، نام کاربری یا نام نمایشی وارد شو</p>
          <form onSubmit={submit} className="form-stack" style={{ maxWidth: 'none', marginTop: 20 }}>
            <label className="field">
              ایمیل، نام کاربری یا نام
              <input
                className="input"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="demo_guest یا guest@stays.demo"
                autoComplete="username"
                required
              />
            </label>
            <label className="field">
              رمز عبور
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
            {error && <p className="error">{error}</p>}
            <button className="btn btn-primary" type="submit">
              ورود
            </button>
          </form>
          <div className="auth-card__footer">
            <p className="muted">تازه به ساباط آمدی؟</p>
            <Link to="/signup" className="btn btn-secondary btn-block">
              ساخت حساب
            </Link>
          </div>
        </div>

        <aside className="auth-card demo-guide demo-guide--auth">
          <DashCollapsible
            id="demo-guide"
            title="مسیر آزمایشی (تأیید · پرداخت)"
            lead="یک مسیر کوتاه برای تست رزرو و پرداخت دمو"
            open={guideOpen}
            onToggle={toggleGuide}
          >
            <div className="demo-guide__creds" role="list">
              <span className="demo-guide__pill" role="listitem">
                <span className="demo-guide__pill-label">مهمان</span>
                <code>demo_guest</code>
              </span>
              <span className="demo-guide__pill" role="listitem">
                <span className="demo-guide__pill-label">میزبان</span>
                <code>demo_host</code>
              </span>
              <span className="demo-guide__pill" role="listitem">
                <span className="demo-guide__pill-label">رمز</span>
                <code>stays-demo</code>
              </span>
            </div>

            <ol className="demo-guide__steps">
              <li>
                <span className="demo-guide__role demo-guide__role--guest">مهمان</span>
                <span className="demo-guide__step-text">اقامتگاه را باز کن · درخواست رزرو</span>
              </li>
              <li>
                <span className="demo-guide__role demo-guide__role--guest">مهمان</span>
                <span className="demo-guide__step-text">سفرهای من: وضعیت در انتظار تأیید (هنوز پرداخت نیست)</span>
              </li>
              <li>
                <span className="demo-guide__role demo-guide__role--host">میزبان</span>
                <span className="demo-guide__step-text">از هدر نمای میزبان را فعال کن · رزروها · تأیید (همان حساب)</span>
              </li>
              <li>
                <span className="demo-guide__role demo-guide__role--guest">مهمان</span>
                <span className="demo-guide__step-text">برگرد به نمای مهمان · سفرهای من · پرداخت آزمایشی</span>
              </li>
            </ol>
          </DashCollapsible>
        </aside>
      </div>
    </div>
  );
}
