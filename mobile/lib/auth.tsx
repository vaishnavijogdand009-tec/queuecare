import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api, setAuthToken, setUnauthorizedHandler } from './api';
import { connectSocket, disconnectSocket } from './socket';
import { registerForPush, unregisterPush } from './push';
import type { Provider, Role, User } from './types';

const TOKEN_KEY = 'queuecare_token';

interface AuthState {
  user: User | null;
  provider: Provider | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { name: string; email: string; password: string; role: Role; phone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: User) => void;
  setProvider: (p: Provider | null) => void;
}

const Ctx = createContext<AuthState | null>(null);

async function saveToken(token: string | null) {
  try {
    if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Secure storage unavailable (for example on web): the session simply will not persist.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);

  const startSession = useCallback(async (token: string) => {
    setAuthToken(token);
    await saveToken(token);
    connectSocket(token);
  }, []);

  const logout = useCallback(async () => {
    await unregisterPush(); // needs the session, so it runs before the token is cleared
    setAuthToken(null);
    disconnectSocket();
    await saveToken(null);
    setUser(null);
    setProvider(null);
  }, []);

  const refresh = useCallback(async () => {
    const me = await api.get<{ user: User; provider: Provider | null }>('/auth/me');
    setUser(me.user);
    setProvider(me.provider);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });
    (async () => {
      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        if (token) {
          await startSession(token);
          await refresh();
        }
      } catch {
        await logout();
      } finally {
        setLoading(false);
      }
    })();
    return () => setUnauthorizedHandler(null);
  }, [logout, refresh, startSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<{ user: User; token: string }>('/auth/login', { email: email.trim(), password }, false);
      await startSession(res.token);
      await refresh();
    },
    [refresh, startSession]
  );

  const register = useCallback(
    async (input: { name: string; email: string; password: string; role: Role; phone?: string }) => {
      const body = { ...input, email: input.email.trim(), phone: input.phone?.trim() || undefined };
      const res = await api.post<{ user: User; token: string }>('/auth/register', body, false);
      await startSession(res.token);
      await refresh();
    },
    [refresh, startSession]
  );

  // Turn on push notifications once someone is signed in (asks for permission on first use).
  useEffect(() => {
    if (user) registerForPush();
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(
    () => ({ user, provider, loading, login, register, logout, refresh, setUser, setProvider }),
    [user, provider, loading, login, register, logout, refresh]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
