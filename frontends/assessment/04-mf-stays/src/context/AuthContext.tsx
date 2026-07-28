import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { staysApi, setToken, getToken, type User } from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';

type AuthCtx = {
  user: User | null;
  loading: boolean;
  login: (login: string, password: string) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    full_name: string;
    username?: string;
    is_host?: boolean;
  }) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  switchDemoRole: (role: 'guest' | 'host') => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return;
    }
    try {
      const res = await staysApi.me();
      setUser(res.user);
    } catch {
      setToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = async (loginId: string, password: string) => {
    const res = await staysApi.login({ login: loginId, password });
    setToken(res.token);
    setUser(res.user);
  };

  const register = async (data: {
    email: string;
    password: string;
    full_name: string;
    username?: string;
    is_host?: boolean;
  }) => {
    const res = await staysApi.register(data);
    setToken(res.token);
    setUser(res.user);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  const switchDemoRole = async (role: 'guest' | 'host') => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const res = await staysApi.demoSwitch(role);
    setToken(res.token);
    setUser(res.user);
    window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));
  };

  return (
    <Ctx.Provider value={{ user, loading, login, register, logout, refresh, switchDemoRole }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside provider');
  return v;
}
