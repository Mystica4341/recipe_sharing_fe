import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { authApi } from '../api';
import type { User } from '../types/models';

interface RegisterPayload {
  email: string;
  username: string;
  displayName: string;
  password: string;
}

interface AuthContextValue {
  currentUser: User | null;
  loadingAuth: boolean;
  isAdmin: boolean;
  isChefOrAdmin: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  loginWithGoogle: (idToken: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_STORAGE_KEY = 'access_token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const refreshProfile = useCallback(async (): Promise<User | null> => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setCurrentUser(null);
      setLoadingAuth(false);
      return null;
    }

    try {
      const user = await authApi.me();
      setCurrentUser(user);
      return user;
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setCurrentUser(null);
      return null;
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const bootstrapSession = async () => {
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!token) {
        if (!cancelled) {
          setCurrentUser(null);
          setLoadingAuth(false);
        }
        return;
      }

      try {
        const user = await authApi.me();
        if (!cancelled) {
          setCurrentUser(user);
        }
      } catch {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        if (!cancelled) {
          setCurrentUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoadingAuth(false);
        }
      }
    };

    void bootstrapSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<User> => {
    const res = await authApi.login({ identifier, password });
    localStorage.setItem(TOKEN_STORAGE_KEY, res.accessToken);
    setCurrentUser(res.user);
    return res.user;
  }, []);

  const loginWithGoogle = useCallback(async (idToken: string): Promise<User> => {
    const res = await authApi.loginWithGoogle(idToken);
    localStorage.setItem(TOKEN_STORAGE_KEY, res.accessToken);
    setCurrentUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<User> => {
    const res = await authApi.register(payload);
    localStorage.setItem(TOKEN_STORAGE_KEY, res.accessToken);
    setCurrentUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setCurrentUser(null);
  }, []);

  const isAdmin = currentUser?.role === 'ADMIN';
  const isChefOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'CHEF';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loadingAuth,
        isAdmin,
        isChefOrAdmin,
        login,
        loginWithGoogle,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
