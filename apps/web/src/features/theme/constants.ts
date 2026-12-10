export const THEME_STORAGE_KEY = 'efi-theme-preference';

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export type EffectiveTheme = 'light' | 'dark';

export const THEME_COLOR_LIGHT = '#edf3fc';
export const THEME_COLOR_DARK = '#0b1524';
