import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { makeTheme, type Theme } from '@/lib/theme';
import { useApp } from '@/store/AppContext';

/** Resolves the effective theme from system preference + manual override. */
export function useTheme(): Theme {
  const system = useColorScheme();
  const { settings } = useApp();
  const scheme = settings.themePreference === 'system' ? (system === 'dark' ? 'dark' : 'light') : settings.themePreference;
  return useMemo(() => makeTheme(scheme), [scheme]);
}
