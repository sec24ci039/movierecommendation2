import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MediaType } from '@reelbay/shared';

export interface GuestSavedItem {
  key: string;
  mediaType: MediaType;
  movieId?: string;
  tvSeriesId?: string;
  tmdbId?: number;
  titleSnapshot: string;
  posterSnapshot?: string | null;
  addedAt: string;
}

export interface GuestProgressItem {
  key: string;
  mediaType: MediaType;
  movieId?: string;
  tvSeriesId?: string;
  episodeId?: string;
  tmdbId?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  titleSnapshot: string;
  posterSnapshot?: string | null;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: string;
}

interface GuestState {
  watchlist: GuestSavedItem[];
  favourites: GuestSavedItem[];
  continueWatching: GuestProgressItem[];
  recentSearches: string[];
  preferences: {
    language: string;
    subtitle: string;
    autoplayNext: boolean;
    autoPreviewTrailer: boolean;
    playbackRate: number;
  };
  toggleWatchlist: (item: Omit<GuestSavedItem, 'addedAt'>) => boolean;
  toggleFavourite: (item: Omit<GuestSavedItem, 'addedAt'>) => boolean;
  saveProgress: (item: Omit<GuestProgressItem, 'updatedAt'>) => void;
  addSearchQuery: (q: string) => void;
  updatePreferences: (patch: Partial<GuestState['preferences']>) => void;
  clearSynced: () => void;
}

export const useGuestStore = create<GuestState>()(
  persist(
    (set, get) => ({
      watchlist: [],
      favourites: [],
      continueWatching: [],
      recentSearches: [],
      preferences: {
        language: 'en',
        subtitle: 'en',
        autoplayNext: true,
        autoPreviewTrailer: false,
        playbackRate: 1.0,
      },

      toggleWatchlist: (item) => {
        const exists = get().watchlist.some((x) => x.key === item.key);
        set((state) => ({
          watchlist: exists
            ? state.watchlist.filter((x) => x.key !== item.key)
            : [{ ...item, addedAt: new Date().toISOString() }, ...state.watchlist],
        }));
        return !exists;
      },

      toggleFavourite: (item) => {
        const exists = get().favourites.some((x) => x.key === item.key);
        set((state) => ({
          favourites: exists
            ? state.favourites.filter((x) => x.key !== item.key)
            : [{ ...item, addedAt: new Date().toISOString() }, ...state.favourites],
        }));
        return !exists;
      },

      saveProgress: (item) => {
        set((state) => {
          const rest = state.continueWatching.filter((x) => x.key !== item.key);
          return {
            continueWatching: [
              { ...item, updatedAt: new Date().toISOString() },
              ...rest,
            ].slice(0, 24),
          };
        });
      },

      addSearchQuery: (q) => {
        const trimmed = q.trim();
        if (!trimmed) return;
        set((state) => ({
          recentSearches: [
            trimmed,
            ...state.recentSearches.filter((x) => x.toLowerCase() !== trimmed.toLowerCase()),
          ].slice(0, 12),
        }));
      },

      updatePreferences: (patch) =>
        set((state) => ({
          preferences: { ...state.preferences, ...patch },
        })),

      clearSynced: () => set({ watchlist: [], favourites: [], continueWatching: [] }),
    }),
    { name: 'reelbay-guest' },
  ),
);
