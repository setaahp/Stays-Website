import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getToken, staysApi, type User } from '../api/client';

type AuthState = {
  user: User | null;
  loading: boolean;
  error: string | null;
};

const AuthContext = createContext<AuthState>({ user: null, loading: true, error: null });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    staysApi
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setError('Session expired — log in via Stays first.'))
      .finally(() => setLoading(false));
  }, []);

  return <AuthContext.Provider value={{ user, loading, error }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
