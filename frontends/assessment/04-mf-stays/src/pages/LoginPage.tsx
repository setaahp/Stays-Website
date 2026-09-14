import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DashCollapsible } from '../components/DashCollapsible';
import { usePersistedOpen } from '../hooks/usePersistedOpen';
import { isDemoChromeEnabled } from '../config/launchScope';
import { looksLikeEmail } from '../lib/usernamePolicy';

const DEMO_GUIDE_OPEN_KEY = 'stays.login.demoGuideOpen';
const DEMO_CHROME = isDemoChromeEnabled();

type Step = 'identifier' | 'method' | 'password' | 'otp';

export function LoginPage() {
  const { login, loginWithEmailOtp } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState<Step>('identifier');
  const [loginId, setLoginId] = useState(DEMO_CHROME ? 'testguest' : '');
  const [password, setPassword] = useState(DEMO_CHROME ? 'Test1234' : '');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [guideOpen, toggleGuide] = usePersistedOpen(DEMO_GUIDE_OPEN_KEY, false);

  const identifier = loginId.trim();
  const isEmail = looksLikeEmail(identifier);

  const continueFromIdentifier = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!identifier) {
      setError('ایمیل یا نام کاربری را وارد کن.');
      return;
    }
    setStep('method');
  };

  const submitPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await login(identifier, password);
      nav('/');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ورود انجام نشد؛ دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  };

  const sendOtp = async () => {
    setError(null);
    setInfo(null);
    if (!isEmail) {
      setError('برای دریافت کد یکبارمصرف باید یک ایمیل معتبر وارد کنی.');
      return;
    }
    setBusy(true);
    try {
      await staysApi.sendEmailLoginOtp({ email: identifier });
      setOtpSent(true);
      setStep('otp');
      setInfo('اگر حسابی با این ایمیل باشد، کد ارسال شد.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ارسال کد انجام نشد؛ دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await loginWithEmailOtp(identifier, otpCode.trim());
      nav('/');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ورود با کد انجام نشد؛ دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  };

  const goBack = () => {
    setError(null);
    setInfo(null);
    if (step === 'password' || step === 'otp') {
      setStep('method');
      setOtpSent(false);
      setOtpCode('');
      return;
    }
    if (step === 'method') {
      setStep('identifier');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-stack">
        <div className="auth-card">
          <h1>خوش آمدی</h1>
          {step === 'identifier' && (
            <p className="muted">ایمیل یا نام کاربری خود را وارد کن</p>
          )}
          {step === 'method' && <p className="muted">چطور می‌خواهی وارد شوی؟</p>}
          {step === 'password' && <p className="muted">رمز عبور حساب «{identifier}»</p>}
          {step === 'otp' && <p className="muted">کد ارسال‌شده به «{identifier}» را وارد کن</p>}

          {step === 'identifier' && (
            <form
              onSubmit={continueFromIdentifier}
              className="form-stack"
              style={{ maxWidth: 'none', marginTop: 20 }}
            >
              <label className="field">
                ایمیل یا نام کاربری
                <input
                  className="input"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder={DEMO_CHROME ? 'demo_guest یا guest@stays.demo' : 'ایمیل یا نام کاربری'}
                  autoComplete="username"
                  required
                />
              </label>
              {error && <p className="error">{error}</p>}
              <button className="btn btn-primary" type="submit">
                ادامه
              </button>
            </form>
          )}

          {step === 'method' && (
            <div className="form-stack" style={{ maxWidth: 'none', marginTop: 20 }}>
              <p className="muted" style={{ margin: 0 }}>
                حساب: <strong>{identifier}</strong>
              </p>
              <button
                className="btn btn-primary"
                type="button"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setStep('password');
                }}
              >
                ورود با رمز
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={busy || !isEmail}
                title={
                  isEmail
                    ? undefined
                    : 'کد یکبارمصرف فقط برای ایمیل فعال است — نام کاربری پشتیبانی نمی‌شود'
                }
                onClick={() => void sendOtp()}
              >
                دریافت کد یکبارمصرف
              </button>
              {!isEmail && (
                <p className="muted" style={{ margin: 0, fontSize: '0.875rem' }}>
                  برای ورود با کد، به‌جای نام کاربری یک ایمیل معتبر وارد کن.
                </p>
              )}
              {error && <p className="error">{error}</p>}
              {info && <p className="muted">{info}</p>}
              <button className="btn btn-secondary btn-block" type="button" onClick={goBack}>
                بازگشت
              </button>
            </div>
          )}

          {step === 'password' && (
            <form
              onSubmit={submitPassword}
              className="form-stack"
              style={{ maxWidth: 'none', marginTop: 20 }}
            >
              <label className="field">
                رمز عبور
                <input
                  className="input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={DEMO_CHROME ? 'off' : 'current-password'}
                  required
                />
              </label>
              {DEMO_CHROME && (
                <p className="muted" style={{ margin: 0 }}>
                  رمز دمو: <code>Test1234</code> — کاربر <code>testguest</code>
                </p>
              )}
              {error && <p className="error">{error}</p>}
              <button className="btn btn-primary" type="submit" disabled={busy}>
                ورود
              </button>
              <button className="btn btn-secondary btn-block" type="button" onClick={goBack}>
                بازگشت
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form
              onSubmit={submitOtp}
              className="form-stack"
              style={{ maxWidth: 'none', marginTop: 20 }}
            >
              <label className="field">
                کد ۶ رقمی
                <input
                  className="input"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="۱۲۳۴۵۶"
                  required
                />
              </label>
              {info && <p className="muted">{info}</p>}
              {error && <p className="error">{error}</p>}
              <button className="btn btn-primary" type="submit" disabled={busy || otpCode.trim().length !== 6}>
                تأیید و ورود
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={busy}
                onClick={() => void sendOtp()}
              >
                {otpSent ? 'ارسال دوباره کد' : 'ارسال کد'}
              </button>
              <button className="btn btn-secondary btn-block" type="button" onClick={goBack}>
                بازگشت
              </button>
            </form>
          )}

          <div className="auth-card__footer">
            <p className="muted">تازه به ساباط آمدی؟</p>
            <Link to="/signup" className="btn btn-secondary btn-block">
              ساخت حساب
            </Link>
          </div>
        </div>

        {DEMO_CHROME && (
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
                  <code>testguest</code>
                </span>
                <span className="demo-guide__pill" role="listitem">
                  <span className="demo-guide__pill-label">میزبان</span>
                  <code>demo_host</code>
                </span>
                <span className="demo-guide__pill" role="listitem">
                  <span className="demo-guide__pill-label">رمز</span>
                  <code>Test1234</code>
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
        )}
      </div>
    </div>
  );
}
