'use client';

import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  applyResolvedPreference,
  getSystemPrefersDark,
  resolveTheme,
} from './apply-theme';
import {
  THEME_STORAGE_KEY,
  type EffectiveTheme,
  type ThemePreference,
} from './constants';

type ThemeState = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      preference: 'system',
      setPreference: (preference) => {
        set({ preference });
        applyResolvedPreference(preference);
      },
    }),
    {
      name: THEME_STORAGE_KEY,
      onRehydrateStorage: () => (state) => {
        if (state?.preference) {
          applyResolvedPreference(state.preference);
        }
      },
    },
  ),
);

function subscribeSystemScheme(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => undefined;
  }
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', onStoreChange);
  return () => media.removeEventListener('change', onStoreChange);
}

export function useEffectiveTheme(): EffectiveTheme {
  const preference = useThemeStore((s) => s.preference);
  const systemDark = useSyncExternalStore(
    subscribeSystemScheme,
    getSystemPrefersDark,
    () => false,
  );
  return resolveTheme(preference, systemDark);
}
