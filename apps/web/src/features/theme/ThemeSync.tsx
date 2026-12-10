'use client';

import { useEffect } from 'react';
import { applyResolvedPreference } from './apply-theme';
import { useThemeStore } from './theme-store';

/** Keeps `html.dark` in sync with preference + OS scheme when set to System. */
export function ThemeSync() {
  const preference = useThemeStore((s) => s.preference);

  useEffect(() => {
    applyResolvedPreference(preference);

    if (preference !== 'system') return;

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyResolvedPreference('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [preference]);

  return null;
}
