import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import api, { registerUnauthorizedHandler } from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      const nextUser = response.data?.user ?? null;
      setUser(nextUser);
      return nextUser;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    api
      .get('/auth/me')
      .then((response) => {
        if (active) {
          setUser(response.data?.user ?? null);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = registerUnauthorizedHandler(() => {
      setUser(null);
    });
    return unsubscribe;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const response = await api.post('/auth/login', {
      email: email.trim(),
      password,
    });
    const authenticatedUser = response.data?.user ?? null;
    setUser(authenticatedUser);
    return authenticatedUser;
  }, []);

  const register = useCallback(
    async ({ name, email, password, role = 'student', adminInviteCode = '' }) => {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      };
      if (role === 'admin' && adminInviteCode.trim()) {
        payload.adminInviteCode = adminInviteCode.trim();
      }
      const response = await api.post('/auth/register', payload);
      const createdUser = response.data?.user ?? null;
      setUser(createdUser);
      return createdUser;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, loading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}

export default AuthContext;
