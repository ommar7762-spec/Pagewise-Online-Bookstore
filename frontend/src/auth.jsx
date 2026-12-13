import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearSession, getRefreshToken, onAuthLost, restoreSession, setSession } from './api';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    onAuthLost(() => setUser(null));
    restoreSession()
      .then((data) => { if (data) setUser(data.user); })
      .finally(() => setLoading(false));
  }, []);

  const authenticate = useCallback(async (path, body) => {
    const data = await api(path, { method: 'POST', body });
    setSession(data);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    login: (email, password) => authenticate('/auth/login', { email, password }),
    register: (name, email, password) => authenticate('/auth/register', { name, email, password }),
    logout: async () => {
      const refreshToken = getRefreshToken();
      try { if (refreshToken) await api('/auth/logout', { method: 'POST', body: { refreshToken } }); } catch { /* ignore */ }
      clearSession();
      setUser(null);
    },
  }), [user, loading, authenticate]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
