import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [loginId, setLoginId] = useState('demo_guest');
  const [password, setPassword] = useState('stays-demo');
  const [error, setError] = useState<string | null>(null);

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
        <div className="demo-guide demo-guide--auth">
          <h2>مسیر آزمایشی (تأیید · پرداخت)</h2>
          <p className="muted">
            <strong>مهمان:</strong> <code>demo_guest</code> · <strong>میزبان:</strong> <code>demo_host</code> ·{' '}
            <strong>رمز:</strong> <code>stays-demo</code>
          </p>
          <ol>
            <li>مهمان: اقامتگاه را باز کن · درخواست رزرو</li>
            <li>سفرهای من: وضعیت در انتظار تأیید (هنوز پرداخت نیست)</li>
            <li>از هدر نمای میزبان را فعال کن · رزروها · تأیید (همان حساب)</li>
            <li>برگرد به نمای مهمان · سفرهای من · پرداخت آزمایشی</li>
          </ol>
        </div>
        <p style={{ marginTop: 16 }}>
          تازه به ساباط آمدی؟ <Link to="/signup">ساخت حساب</Link>
        </p>
      </div>
    </div>
  );
}
