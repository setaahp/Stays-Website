import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

const REF_HIT_KEY = 'sabat_refer_hit';

export function SignupPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const refCode = params.get('ref');
  const referHitDone = useRef(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params.get('intent') === 'host') setIsHost(true);
  }, [params]);

  useEffect(() => {
    if (!refCode || referHitDone.current) return;
    const key = `${REF_HIT_KEY}:${refCode.toUpperCase()}`;
    if (sessionStorage.getItem(key)) return;
    referHitDone.current = true;
    staysApi
      .referHit(refCode)
      .then(() => sessionStorage.setItem(key, '1'))
      .catch(() => {});
  }, [refCode]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await register({
        email,
        password,
        full_name: fullName,
        username: username.trim() || undefined,
        // is_host is set only after first listing publish — not at signup.
      });
      nav(isHost || params.get('intent') === 'host' ? '/host/become' : '/');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ثبت‌نام انجام نشد؛ دوباره تلاش کن.');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>شروع سفرت با ساباط</h1>
        <p className="muted">یک نام کاربری انتخاب کن تا بعداً با همان وارد شوی</p>
        <form onSubmit={submit} className="form-stack" style={{ maxWidth: 'none', marginTop: 20 }}>
          <label className="field">
            نام کامل
            <input
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثلاً محمد رضایی"
              required
            />
          </label>
          <label className="field">
            نام کاربری
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="مثلاً sara_travel"
              autoComplete="username"
            />
          </label>
          <label className="field">
            ایمیل
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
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
              autoComplete="new-password"
              required
            />
          </label>
          <label className="field field--check">
            <input type="checkbox" checked={isHost} onChange={(e) => setIsHost(e.target.checked)} />
            می‌خواهم میزبان شوم
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary" type="submit">
            ساخت حساب
          </button>
        </form>
        <div className="auth-card__footer">
          <p className="muted">قبلاً حساب داری؟</p>
          <Link to="/login" className="btn btn-secondary btn-block">
            ورود
          </Link>
        </div>
      </div>
    </div>
  );
}
