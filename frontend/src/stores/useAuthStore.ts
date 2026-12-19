import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserRole } from '@reelbay/shared';
import { apiFetch, configureApiAuth } from '../services/api';

export interface ViewerProfileItem {
  id: string;
  name: string;
  avatarColor: string;
  isKids: boolean;
  preferredLanguage: string;
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  preferredLanguage: string;
  preferredSubtitle: string;
  autoplayNext: boolean;
  autoPreviewTrailer: boolean;
  defaultQuality: string;
  defaultPlaybackRate: number;
  createdAt: string;
}

interface AuthState {
  user: UserProfile | null;
  activeProfile: ViewerProfileItem | null;
  accessToken: string | null;
  refreshToken: string | null;
  isBootstrapped: boolean;
  setSession: (user: UserProfile, accessToken: string, refreshToken?: string | null) => void;
  setUser: (user: UserProfile | null) => void;
  setActiveProfile: (profile: ViewerProfileItem | null) => void;
  clearSession: () => void;
  bootstrap: () => Promise<void>;
  refreshSession: () => Promise<string | null>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      activeProfile: null,
      accessToken: null,
      refreshToken: null,
      isBootstrapped: false,

      setSession: (user, accessToken, refreshToken) =>
        set({
          user,
          accessToken,
          refreshToken: refreshToken ?? get().refreshToken,
          isBootstrapped: true,
        }),

      setUser: (user) => set({ user }),

      setActiveProfile: (activeProfile) => set({ activeProfile }),

      clearSession: () =>
        set({ user: null, activeProfile: null, accessToken: null, refreshToken: null, isBootstrapped: true }),

      refreshSession: async () => {
        try {
          const rt = get().refreshToken;
          const res = await apiFetch<{
            user: UserProfile;
            accessToken: string;
            refreshToken: string;
          }>('/auth/refresh', {
            method: 'POST',
            body: JSON.stringify(rt ? { refreshToken: rt } : {}),
            skipAuthRefresh: true,
          });
          set({
            user: res.user,
            accessToken: res.accessToken,
            refreshToken: res.refreshToken,
            isBootstrapped: true,
          });
          return res.accessToken;
        } catch {
          set({ user: null, accessToken: null, refreshToken: null, isBootstrapped: true });
          return null;
        }
      },

      bootstrap: async () => {
        const token = get().accessToken;
        if (!token) {
          set({ isBootstrapped: true });
          return;
        }
        try {
          const res = await apiFetch<{ user: UserProfile }>('/auth/me');
          set({ user: res.user, isBootstrapped: true });
        } catch {
          await get().refreshSession();
        }
      },

      logout: async () => {
        try {
          const rt = get().refreshToken;
          await apiFetch('/auth/logout', {
            method: 'POST',
            body: JSON.stringify(rt ? { refreshToken: rt } : {}),
            skipAuthRefresh: true,
          });
        } catch {
          // ignore
        }
        get().clearSession();
      },
    }),
    {
      name: 'reelbay-auth',
      partialize: (state) => ({
        user: state.user,
        activeProfile: state.activeProfile,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    },
  ),
);

configureApiAuth(
  () => useAuthStore.getState().accessToken,
  () => useAuthStore.getState().refreshSession(),
);
