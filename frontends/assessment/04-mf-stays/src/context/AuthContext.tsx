import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  staysApi,
  setAuthTokens,
  clearAuthTokens,
  getToken,
  type User,
} from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';

export type ViewMode = 'guest' | 'host';

type AuthCtx = {
  user: User | null;
  loading: boolean;
  viewMode: ViewMode;
  /** Guest vs host UI chrome for the same logged-in user. */
  isHostMode: boolean;
  login: (login: string, password: string) => Promise<void>;
  loginWithEmailOtp: (email: string, code: string) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    full_name: string;
    username: string;
    is_host?: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setViewMode: (mode: ViewMode) => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

const VIEW_MODE_KEY = 'sabat_view_mode';

function loadStoredViewMode(userId: number): ViewMode {
  try {
    return localStorage.getItem(`${VIEW_MODE_KEY}:${userId}`) === 'host' ? 'host' : 'guest';
  } catch {
    return 'guest';
  }
}

function storeViewMode(userId: number, mode: ViewMode) {
  try {
    localStorage.setItem(`${VIEW_MODE_KEY}:${userId}`, mode);
  } catch {
    /* ignore */
  }
}

function resolveViewMode(user: User, preferred: ViewMode): ViewMode {
  if (preferred === 'host' && user.is_host) return 'host';
  return 'guest';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewModeState] = useState<ViewMode>('guest');

  const refresh = useCallback(async () => {
    // Access token is memory-only; on reload restore via httpOnly refresh cookie if present.
    if (!getToken()) {
      try {
        const rotated = await staysApi.refreshSession();
        setAuthTokens(rotated.access_token ?? rotated.token);
      } catch {
        clearAuthTokens();
        setUser(null);
        setViewModeState('guest');
        return;
      }
    }
    if (!getToken()) {
      setUser(null);
      setViewModeState('guest');
      return;
    }
    try {
      const res = await staysApi.me();
      setUser(res.user);
      setViewModeState((prev) => resolveViewMode(res.user, prev));
    } catch {
      clearAuthTokens();
      setUser(null);
      setViewModeState('guest');
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  useEffect(() => {
    if (!user) {
      setViewModeState('guest');
      return;
    }
    const stored = loadStoredViewMode(user.id);
    setViewModeState(resolveViewMode(user, stored));
  }, [user?.id, user?.is_host]);

  const isHostMode = viewMode === 'host' && Boolean(user?.is_host);

  const setViewMode = useCallback(
    async (mode: ViewMode) => {
      if (!user) return;
      window.scrollTo({ top: 0, behavior: 'auto' });
      // Host mode requires is_host (set on first listing publish). Never flip the flag here.
      const resolved = resolveViewMode(user, mode);
      setViewModeState(resolved);
      storeViewMode(user.id, resolved);
      window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));
    },
    [user],
  );

  const login = async (loginId: string, password: string) => {
    const res = await staysApi.login({ login: loginId, password });
    setAuthTokens(res.access_token ?? res.token);
    await refresh();
  };

  const loginWithEmailOtp = async (email: string, code: string) => {
    const res = await staysApi.verifyEmailLoginOtp({ email, code });
    setAuthTokens(res.access_token ?? res.token);
    await refresh();
  };

  const register = async (data: {
    email: string;
    password: string;
    full_name: string;
    username: string;
    is_host?: boolean;
  }) => {
    const res = await staysApi.register(data);
    setAuthTokens(res.access_token ?? res.token);
    await refresh();
    // is_host is granted only after first listing publish — never at signup.
  };

  const logout = async () => {
    try {
      await staysApi.logout();
    } catch {
      /* still clear local session */
    }
    clearAuthTokens();
    setUser(null);
    setViewModeState('guest');
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      viewMode,
      isHostMode,
      login,
      loginWithEmailOtp,
      register,
      logout,
      refresh,
      setViewMode,
    }),
    [user, loading, viewMode, isHostMode, refresh, setViewMode],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside provider');
  return v;
}
