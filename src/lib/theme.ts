/**
 * Centralized design tokens — the ONLY place raw colors/sizes live.
 * Screens consume these via the themed `useTheme()` hook.
 */

import { Platform } from 'react-native';

export const palette = {
  indigo500: '#4F46E5',
  indigo600: '#4338CA',
  indigo100: '#E0E7FF',
  teal400: '#2DD4BF',
  teal500: '#14B8A6',
  teal100: '#CCFBF1',
  success500: '#22C55E',
  success100: '#DCFCE7',
  warning500: '#F59E0B',
  warning100: '#FEF3C7',
  danger500: '#EF4444',
  danger100: '#FEE2E2',
  cream: '#FAF9F6',
  charcoalIndigo: '#1A1B2E',
  textLight: '#1E1E2E',
  textDark: '#F5F5F7',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const typography = {
  titleXL: 28,
  titleLG: 22,
  titleMD: 18,
  body: 15,
  bodySM: 13,
  caption: 11,
} as const;

/** Minimum touch target per Apple HIG / Material guidance. */
export const MIN_TOUCH_TARGET = 44;

export const fontFamilies = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/**
 * Elevation system. iOS uses soft ambient shadows; Android uses elevation.
 * Applied only on elevated surfaces in light mode (shadows read as mud on
 * dark surfaces).
 */
export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#1E1E2E' as const,
      shadowOpacity: 0.07,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
    android: { elevation: 2 },
    default: {},
  }),
  float: Platform.select({
    ios: {
      shadowColor: '#1E1E2E' as const,
      shadowOpacity: 0.14,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
    },
    android: { elevation: 6 },
    default: {},
  }),
} as const;

export interface ThemeColors {
  background: string;
  card: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentSoft: string;
  accentOn: string;
  secondary: string;
  secondarySoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  inputBg: string;
  skeleton: string;
  tabBar: string;
  tabBarBorder: string;
  overlay: string;
}

const lightColors: ThemeColors = {
  background: palette.cream,
  card: palette.white,
  cardBorder: '#ECEAE4',
  textPrimary: palette.textLight,
  textSecondary: '#55565F',
  textTertiary: '#8B8C97',
  accent: palette.indigo500,
  accentSoft: palette.indigo100,
  accentOn: palette.white,
  secondary: palette.teal500,
  secondarySoft: palette.teal100,
  success: '#16A34A',
  successSoft: palette.success100,
  warning: '#D97706',
  warningSoft: palette.warning100,
  danger: '#DC2626',
  dangerSoft: palette.danger100,
  inputBg: '#F4F2ED',
  skeleton: '#E9E6DF',
  tabBar: palette.white,
  tabBarBorder: '#ECEAE4',
  overlay: 'rgba(30, 30, 46, 0.45)',
};

const darkColors: ThemeColors = {
  background: palette.charcoalIndigo,
  card: '#232437',
  cardBorder: '#31324A',
  textPrimary: palette.textDark,
  textSecondary: '#B9BAC7',
  textTertiary: '#83849A',
  accent: '#7C74F2',
  accentSoft: '#2E2D52',
  accentOn: palette.white,
  secondary: palette.teal400,
  secondarySoft: '#1E3D3A',
  success: palette.success500,
  successSoft: '#153424',
  warning: palette.warning500,
  warningSoft: '#3B2F14',
  danger: '#F87171',
  dangerSoft: '#3D1D20',
  inputBg: '#2A2B42',
  skeleton: '#2A2B42',
  tabBar: '#1F2033',
  tabBarBorder: '#31324A',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

export const colorSchemes = {
  light: lightColors,
  dark: darkColors,
} as const;

export type ColorSchemeName = keyof typeof colorSchemes;

export interface Theme {
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  fonts: typeof fontFamilies;
  shadows: typeof shadows;
  isDark: boolean;
}

export const makeTheme = (scheme: ColorSchemeName): Theme => ({
  colors: colorSchemes[scheme],
  spacing,
  radius,
  typography,
  fonts: fontFamilies,
  shadows,
  isDark: scheme === 'dark',
});
