import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { login as apiLogin, signup as apiSignup } from '../lib/api.js';

const STORAGE_KEY = 'krikbuzz_auth_v1';

function readStoredAuth() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user) {
      return { token: parsed.token, user: parsed.user };
    }
  } catch {
    // Ignore storage errors
  }
  return { token: null, user: null };
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(readStoredAuth);
  const [modalOpen, setModalOpen] = useState(false);

  const persist = useCallback((next) => {
    setAuthState(next);
    try {
      if (next.token && next.user) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await apiLogin({ email, password });
      persist({ token: data.token, user: data.user });
      setModalOpen(false);
      return data;
    },
    [persist]
  );

  const signup = useCallback(
    async ({ email, password, name }) => {
      const data = await apiSignup({ email, password, name });
      persist({ token: data.token, user: data.user });
      setModalOpen(false);
      return data;
    },
    [persist]
  );

  const logout = useCallback(() => {
    persist({ token: null, user: null });
  }, [persist]);

  const value = useMemo(
    () => ({
      token: authState.token,
      user: authState.user,
      isAuthenticated: Boolean(authState.token && authState.user),
      login,
      signup,
      logout,
      modalOpen,
      openAuthModal: () => setModalOpen(true),
      closeAuthModal: () => setModalOpen(false),
    }),
    [authState, login, signup, logout, modalOpen]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
