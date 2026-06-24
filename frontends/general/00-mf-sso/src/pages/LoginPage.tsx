import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import LoginIcon from '@mui/icons-material/Login';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';

const API_LOGIN = '/api/v1/sso/login';
const API_AUTH_CONFIG = '/api/v1/sso/auth-config';

const SHELL_ORIGIN = (() => {
  const raw = (import.meta.env.VITE_SHELL_URL as string | undefined) ?? 'http://localhost:5173/';
  try {
    return new URL(raw).origin;
  } catch {
    return 'http://localhost:5173';
  }
})();

type ExternalProvider = {
  id: string;
  displayName: string;
  startPath: string;
};

type AuthConfig = {
  passwordLoginEnabled: boolean;
  passwordLoginDisabledMessageFa: string;
  externalProviders: ExternalProvider[];
};

function resolvePostLoginUrl(returnUrlParam: string | null): string {
  const raw = (returnUrlParam ?? '').trim();
  if (!raw || raw === '/') {
    return `${SHELL_ORIGIN}/`;
  }
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  return `${SHELL_ORIGIN}${path}`;
}

function resolveReturnToPath(returnUrl: string): string {
  const raw = String(returnUrl ?? '').trim() || '/';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const u = new URL(raw);
    return `${u.pathname}${u.search}${u.hash}` || '/';
  } catch {
    return '/';
  }
}

function externalStartUrl(provider: ExternalProvider, returnUrl: string): string {
  const returnTo = resolveReturnToPath(returnUrl);
  const q = new URLSearchParams({ returnTo });
  return `${provider.startPath}?${q.toString()}`;
}

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const [cellphone, setCellphone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [configLoading, setConfigLoading] = useState(true);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const autoRedirectDone = useRef(false);

  const returnUrl = useMemo(
    () => resolvePostLoginUrl(searchParams.get('returnUrl')),
    [searchParams],
  );

  const externalProviders = authConfig?.externalProviders ?? [];
  const passwordLoginEnabled = authConfig?.passwordLoginEnabled !== false;

  const startExternalLogin = useCallback(
    (provider: ExternalProvider) => {
      window.location.href = externalStartUrl(provider, returnUrl);
    },
    [returnUrl],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(API_AUTH_CONFIG, { credentials: 'include' });
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.data) {
          setAuthConfig(json.data as AuthConfig);
        } else if (!cancelled) {
          setAuthConfig({
            passwordLoginEnabled: true,
            passwordLoginDisabledMessageFa: '',
            externalProviders: [],
          });
        }
      } catch {
        if (!cancelled) {
          setAuthConfig({
            passwordLoginEnabled: true,
            passwordLoginDisabledMessageFa: '',
            externalProviders: [],
          });
        }
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (configLoading || !authConfig || autoRedirectDone.current) return;
    if (passwordLoginEnabled) return;
    if (externalProviders.length !== 1) return;
    autoRedirectDone.current = true;
    startExternalLogin(externalProviders[0]!);
  }, [authConfig, configLoading, externalProviders, passwordLoginEnabled, startExternalLogin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!passwordLoginEnabled) {
      setError(authConfig?.passwordLoginDisabledMessageFa || 'ورود با رمز عبور غیرفعال است.');
      return;
    }
    if (!cellphone.trim() || !password) {
      setError('شماره تلفن همراه و رمز عبور را وارد کنید.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(API_LOGIN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cellphone: cellphone.trim(), password }),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        window.location.href = returnUrl;
        return;
      }
      if (res.status === 403 && data?.code === 'PASSWORD_LOGIN_DISABLED') {
        setError(data?.error || authConfig?.passwordLoginDisabledMessageFa || 'ورود با رمز عبور غیرفعال است.');
        return;
      }
      setError(
        data?.error ||
          (res.status === 401
            ? 'شماره تلفن همراه یا رمز عبور اشتباه است.'
            : 'خطا در ورود. دوباره تلاش کنید.'),
      );
    } catch {
      setError('اتصال برقرار نشد. لطفاً اتصال شبکه را بررسی کنید.');
    } finally {
      setLoading(false);
    }
  };

  const showPasswordForm = passwordLoginEnabled;
  const showExternalProviders = externalProviders.length > 0;
  const onlyExternal = !passwordLoginEnabled && showExternalProviders;

  const subtitle = useMemo(() => {
    if (onlyExternal && externalProviders.length > 1) {
      return 'برای ورود یکی از روش‌های زیر را انتخاب کنید.';
    }
    if (onlyExternal) {
      return 'در حال انتقال به سامانهٔ ورود یکپارچه…';
    }
    if (showExternalProviders) {
      return 'با شماره موبایل و رمز عبور یا ورود یکپارچه وارد شوید.';
    }
    return 'شماره تلفن همراه و رمز عبور خود را وارد کنید.';
  }, [onlyExternal, externalProviders.length, showExternalProviders]);

  if (configLoading || (onlyExternal && externalProviders.length === 1)) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
          p: 2,
        }}
      >
        <Stack spacing={2} alignItems="center">
          <CircularProgress />
          <Typography variant="body2" color="text.secondary">
            {onlyExternal ? 'در حال انتقال به ورود یکپارچه…' : 'در حال بارگذاری…'}
          </Typography>
        </Stack>
      </Box>
    );
  }

  if (!passwordLoginEnabled && !showExternalProviders) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
          p: 2,
        }}
      >
        <Paper elevation={2} sx={{ width: '100%', maxWidth: 420, p: 4, borderRadius: 2 }}>
          <Alert severity="error">
            {authConfig?.passwordLoginDisabledMessageFa ||
              'ورود با رمز عبور غیرفعال است و SSO بیرونی پیکربندی نشده است.'}
          </Alert>
        </Paper>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      <Paper
        elevation={2}
        sx={{
          width: '100%',
          maxWidth: 420,
          p: 4,
          borderRadius: 2,
        }}
        component={showPasswordForm ? 'form' : 'div'}
        onSubmit={showPasswordForm ? handleSubmit : undefined}
      >
        <Typography variant="h5" component="h1" gutterBottom sx={{ fontWeight: 700, textAlign: 'center' }}>
          ورود
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mb: 3 }}>
          {subtitle}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {!passwordLoginEnabled && authConfig?.passwordLoginDisabledMessageFa ? (
          <Alert severity="info" sx={{ mb: 2 }}>
            {authConfig.passwordLoginDisabledMessageFa}
          </Alert>
        ) : null}

        {showExternalProviders ? (
          <Stack spacing={1.5} sx={{ mb: showPasswordForm ? 3 : 0 }}>
            {externalProviders.map((provider) => (
              <Button
                key={provider.id}
                variant={onlyExternal ? 'contained' : 'outlined'}
                fullWidth
                size="large"
                startIcon={<OpenInNewRoundedIcon />}
                onClick={() => startExternalLogin(provider)}
                disabled={loading}
              >
                {provider.displayName}
              </Button>
            ))}
          </Stack>
        ) : null}

        {showPasswordForm && showExternalProviders ? (
          <Divider sx={{ mb: 3 }}>یا</Divider>
        ) : null}

        {showPasswordForm ? (
          <>
            <TextField
              label="شماره تلفن همراه"
              value={cellphone}
              onChange={(e) => setCellphone(e.target.value)}
              fullWidth
              autoComplete="cellphone"
              autoFocus={!showExternalProviders}
              disabled={loading}
              sx={{ mb: 2 }}
            />
            <TextField
              label="رمز عبور"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              fullWidth
              autoComplete="current-password"
              disabled={loading}
              sx={{ mb: 3 }}
            />
            <Button
              type="submit"
              variant="contained"
              fullWidth
              size="large"
              startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <LoginIcon />}
              disabled={loading}
            >
              {loading ? 'در حال ورود...' : 'ورود با رمز عبور'}
            </Button>
          </>
        ) : null}
      </Paper>
    </Box>
  );
}
