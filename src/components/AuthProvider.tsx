'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface ClientUser {
  id: string;
  email: string;
  emailVerified: boolean;
  role: 'user' | 'support_agent' | 'moderator' | 'admin' | 'super_admin';
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  locationCity: string;
  locationRegion: string;
  locationCountry: string;
  datingOptIn: boolean;
  reputationScore: number;
  avgRating: number;
  reviewCount: number;
  completedTasksCount: number;
}

interface AuthCtx {
  user: ClientUser | null;
  unreadNotifications: number;
  unreadMessages: number;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx>({
  user: null,
  unreadNotifications: 0,
  unreadMessages: 0,
  loading: true,
  refresh: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.data?.user) {
        setUser(json.data.user);
        setUnreadNotifications(Number(json.data.unreadNotifications || 0));
        setUnreadMessages(Number(json.data.unreadMessages || 0));
      } else {
        setUser(null);
        setUnreadNotifications(0);
        setUnreadMessages(0);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setUnreadNotifications(0);
    setUnreadMessages(0);
    window.location.href = '/';
  }, []);

  return (
    <AuthContext.Provider value={{ user, unreadNotifications, unreadMessages, loading, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
