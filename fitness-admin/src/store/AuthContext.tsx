// 当前登录的管理员（全局共享）：登录后拉取 /auth/me，页面用 useAuth() 读取
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getProfile } from '../api/auth';
import { getToken } from '../api/request';
import type { AdminProfile } from '../types';

interface AuthState {
  me: AdminProfile | null;
  loading: boolean;
  /** 重新拉取当前账号（登录、改密码、开二次验证后调用） */
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({ me: null, loading: false, reload: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(!!getToken());

  const reload = useCallback(async () => {
    if (!getToken()) {
      setMe(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setMe(await getProfile());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return <AuthContext.Provider value={{ me, loading, reload }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
