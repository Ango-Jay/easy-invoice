import {
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
  THEME_PREFERENCES,
  THEME_STORAGE_KEY,
  type EffectiveTheme,
  type ThemePreference,
} from './constants';

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    typeof value === 'string' &&
    (THEME_PREFERENCES as readonly string[]).includes(value)
  );
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveTheme(
  preference: ThemePreference,
  systemDark: boolean = getSystemPrefersDark(),
): EffectiveTheme {
  if (preference === 'system') return systemDark ? 'dark' : 'light';
  return preference;
}

export function getStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return 'system';
    // Zustand persist stores JSON: { state: { preference }, version }
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'state' in parsed &&
      parsed.state &&
      typeof parsed.state === 'object' &&
      'preference' in parsed.state &&
      isThemePreference(parsed.state.preference)
    ) {
      return parsed.state.preference;
    }
    if (isThemePreference(parsed)) return parsed;
  } catch {
    // ignore corrupt storage
  }
  return 'system';
}

export function applyThemeClass(effective: EffectiveTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', effective === 'dark');
  root.style.colorScheme = effective;

  const themeColor = effective === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', themeColor);
}

export function applyResolvedPreference(preference: ThemePreference): EffectiveTheme {
  const effective = resolveTheme(preference);
  applyThemeClass(effective);
  return effective;
}

/** Inline script source for FOUC-safe boot (must stay sync with getStoredPreference). */
export const THEME_BOOT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var raw=localStorage.getItem(k);var pref='system';if(raw){try{var p=JSON.parse(raw);if(p&&p.state&&typeof p.state.preference==='string')pref=p.state.preference;else if(typeof p==='string')pref=p;}catch(e){}}var dark=pref==='dark'||(pref!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',dark);r.style.colorScheme=dark?'dark':'light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',dark?${JSON.stringify(THEME_COLOR_DARK)}:${JSON.stringify(THEME_COLOR_LIGHT)});}catch(e){}})();`;
