import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { userApi } from '../api';
import type { User } from '../types/models';

interface AuthContextValue {
  currentUser: User | null;
  availableUsers: User[];
  loadingUsers: boolean;
  selectUser: (user: User | null) => void;
  refreshUsers: () => Promise<User[]>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = 'recipe_sharing_active_user_id';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(true);

  const refreshUsers = useCallback(async (): Promise<User[]> => {
    try {
      const users = await userApi.getAll(false);
      setAvailableUsers(users);
      const savedId = localStorage.getItem(STORAGE_KEY);
      if (savedId) {
        const found = users.find((u) => u.id === savedId) ?? null;
        setCurrentUser(found);
      } else if (users.length > 0) {
        // Default to the seeded regular foodie account for effortless testing
        const defaultUser =
          users.find((u) => u.username === 'foodieminh') ??
          users.find((u) => u.role === 'ADMIN') ??
          users[0];
        setCurrentUser(defaultUser);
        localStorage.setItem(STORAGE_KEY, defaultUser.id);
      }
      return users;
    } catch {
      return [];
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        const users = await userApi.getAll(false);
        if (cancelled) return;
        setAvailableUsers(users);
        const savedId = localStorage.getItem(STORAGE_KEY);
        if (savedId) {
          setCurrentUser(users.find((u) => u.id === savedId) ?? null);
        } else if (users.length > 0) {
          const defaultUser =
            users.find((u) => u.username === 'foodieminh') ??
            users.find((u) => u.role === 'ADMIN') ??
            users[0];
          setCurrentUser(defaultUser);
          localStorage.setItem(STORAGE_KEY, defaultUser.id);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoadingUsers(false);
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectUser = (user: User | null) => {
    setCurrentUser(user);
    if (user) {
      localStorage.setItem(STORAGE_KEY, user.id);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const signOut = () => {
    setCurrentUser(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        availableUsers,
        loadingUsers,
        selectUser,
        refreshUsers,
        signOut,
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
