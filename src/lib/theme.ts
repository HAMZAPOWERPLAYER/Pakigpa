/**
 * Centralized design tokens — the ONLY place raw colors/sizes live.
 * Screens consume these via the themed `useTheme()` hook.
 *
 * Part 5: refreshed indigo/violet identity with a cyan secondary,
 * purpose-built light/dark palettes (never a pure-black dark surface),
 * additive semantic tokens and pure WCAG contrast helpers.
 */

import { Platform } from 'react-native';

export const palette = {
  // Legacy brand ramp (kept for existing references).
  indigo500: '#4F46E5',
  indigo600: '#4338CA',
  indigo100: '#E0E7FF',
  teal400: '#2DD4BF',
  teal500: '#14B8A6',
  teal100: '#CCFBF1',
  success500: '#22C55E',
  success100: '#DCFCE7',
  warning500: '#F59E0B',
  warning400: '#FBBF24',
  warning100: '#FEF3C7',
  danger500: '#EF4444',
  danger100: '#FEE2E2',
  cream: '#FAF9F6',
  charcoalIndigo: '#1A1B2E',
  textLight: '#1E1E2E',
  textDark: '#F5F5F7',
  white: '#FFFFFF',
  black: '#000000',
  // Part 5 brand additions.
  brandIndigo: '#5142D9',
  brandIndigoDeep: '#4338CA',
  brandVioletDeep: '#6D28D9',
  brandCyan: '#0B7F89',
  brandCyanBright: '#27B9C5',
  brandCyanLight: '#53CFD2',
  ink: '#19182A',
  paper: '#F7F7FB',
  darkBackground: '#11121B',
  darkSurface: '#1B1D29',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  /** Standard vertical gap between page sections. */
  section: 20,
} as const;

export const radius = {
  xs: 6,
  sm: 8,
  md: 12,
  control: 14,
  lg: 16,
  card: 18,
  xl: 24,
  sheet: 24,
  full: 999,
} as const;

export const typography = {
  display: 34,
  titleXL: 28,
  titleLG: 22,
  titleMD: 18,
  titleSM: 16,
  body: 15,
  bodySM: 13,
  caption: 11,
  micro: 10,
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
      shadowColor: palette.ink,
      shadowOpacity: 0.08,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
    android: { elevation: 2 },
    default: {},
  }),
  float: Platform.select({
    ios: {
      shadowColor: palette.ink,
      shadowOpacity: 0.16,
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
  /** @deprecated Use `border`; kept as an alias for existing screens. */
  cardBorder: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentSoft: string;
  accentOn: string;
  secondary: string;
  /** Darker cyan for text on tinted `secondarySoft` surfaces (AA). */
  secondaryStrong: string;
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
  /** Muted/secondary surface (chips, inset panels). */
  surfaceMuted: string;
  /** Progress/ring track color. */
  track: string;
  /** Visible keyboard focus ring. */
  focusRing: string;
  /** Chart gridlines. */
  chartGrid: string;
  /** Chart line/stroke. */
  chartLine: string;
  /** Chart data points. */
  chartPoint: string;
  /** Primary GPA summary gradient start. */
  gradientStart: string;
  /** Primary GPA summary gradient end. */
  gradientEnd: string;
  /** Text/icon color on top of the gradient. */
  onGradient: string;
  /** Secondary text/icon color on top of the gradient. */
  onGradientMuted: string;
}

const lightColors: ThemeColors = {
  background: '#F7F7FB',
  card: '#FFFFFF',
  cardBorder: '#E7E6F0',
  border: '#E7E6F0',
  borderStrong: '#D8D6E8',
  textPrimary: '#19182A',
  // Darker than the initial #6F7082 proposal so 12–13px text clears AA.
  textSecondary: '#5E5F73',
  textTertiary: '#6F7082',
  accent: '#5142D9',
  accentSoft: '#E9E7FC',
  accentOn: '#FFFFFF',
  secondary: '#0B7F89',
  secondaryStrong: '#0A5E68',
  secondarySoft: '#E1F3F4',
  success: '#15803D',
  successSoft: palette.success100,
  warning: '#B45309',
  warningSoft: palette.warning100,
  // Slightly deepened from #DC2626 so labels clear AA on both white and
  // the #FEE2E2 soft surface (white-on-danger stays AA too).
  danger: '#C62828',
  dangerSoft: palette.danger100,
  inputBg: '#F0EFF8',
  skeleton: '#E6E4F2',
  tabBar: '#FFFFFF',
  tabBarBorder: '#E7E6F0',
  overlay: 'rgba(25, 24, 42, 0.48)',
  surfaceMuted: '#F0EFF8',
  track: '#E7E5F4',
  focusRing: '#5142D9',
  chartGrid: '#E7E6F0',
  chartLine: '#5142D9',
  chartPoint: '#0B7F89',
  gradientStart: '#4338CA',
  gradientEnd: '#6D28D9',
  onGradient: '#FFFFFF',
  onGradientMuted: 'rgba(255, 255, 255, 0.78)',
};

const darkColors: ThemeColors = {
  background: '#11121B',
  card: '#1B1D29',
  cardBorder: '#34364A',
  border: '#34364A',
  borderStrong: '#454861',
  textPrimary: '#F4F3FA',
  textSecondary: '#AAAABD',
  textTertiary: '#9697AC',
  accent: '#A69BFF',
  accentSoft: '#2C2A52',
  accentOn: '#17142E',
  secondary: '#53CFD2',
  secondaryStrong: '#7FE3E5',
  secondarySoft: '#123A3E',
  success: palette.success500,
  successSoft: '#153424',
  warning: palette.warning500,
  warningSoft: '#3B2F14',
  danger: '#F87171',
  dangerSoft: '#3D1D20',
  inputBg: '#242639',
  skeleton: '#2A2C42',
  tabBar: '#1B1D29',
  tabBarBorder: '#34364A',
  overlay: 'rgba(4, 5, 12, 0.64)',
  surfaceMuted: '#242639',
  track: '#2E3047',
  focusRing: '#A69BFF',
  chartGrid: '#34364A',
  chartLine: '#A69BFF',
  chartPoint: '#53CFD2',
  gradientStart: '#34306E',
  gradientEnd: '#2A2758',
  onGradient: '#F4F3FA',
  onGradientMuted: 'rgba(244, 243, 250, 0.76)',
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

/* ------------------------------------------------------------------ */
/* Pure color / contrast helpers (node-testable, no RN rendering)     */
/* ------------------------------------------------------------------ */

export interface RGB {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface RGBA extends RGB {
  readonly a: number;
}

const HEX_RE = /^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_RE = /^rgba?\(\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/;

function channelTo255(raw: string): number {
  const value = raw.trim();
  if (value.endsWith('%')) {
    return Math.round((parseFloat(value) / 100) * 255);
  }
  return Math.round(parseFloat(value));
}

function alphaToUnit(raw: string | undefined): number {
  if (raw === undefined || raw === '') return 1;
  const value = raw.trim();
  if (value.endsWith('%')) return Math.max(0, Math.min(1, parseFloat(value) / 100));
  return Math.max(0, Math.min(1, parseFloat(value)));
}

/** Parses `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()` strings. */
export function parseColor(input: string): RGBA | null {
  if (typeof input !== 'string') return null;
  const value = input.trim();

  const hexMatch = HEX_RE.exec(value);
  if (hexMatch?.[1]) {
    let hex = hexMatch[1];
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    if ([r, g, b].some((n) => Number.isNaN(n))) return null;
    return { r, g, b, a: Number.isNaN(a) ? 1 : a };
  }

  const rgbMatch = RGB_RE.exec(value);
  if (rgbMatch) {
    const r = channelTo255(rgbMatch[1] ?? '0');
    const g = channelTo255(rgbMatch[2] ?? '0');
    const b = channelTo255(rgbMatch[3] ?? '0');
    const a = alphaToUnit(rgbMatch[4]);
    if ([r, g, b].some((n) => Number.isNaN(n))) return null;
    return {
      r: Math.max(0, Math.min(255, r)),
      g: Math.max(0, Math.min(255, g)),
      b: Math.max(0, Math.min(255, b)),
      a,
    };
  }

  return null;
}

/** Converts any supported color to an `rgba()` CSS string. */
export function toRgbaString(input: string): string | null {
  const c = parseColor(input);
  if (!c) return null;
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${Number(c.a.toFixed(3))})`;
}

/** Returns `input` as an opaque `rgb()` string, compositing alpha over `background` (white by default). */
export function flattenColor(input: string, background: string | RGB = palette.white): string | null {
  const fg = parseColor(input);
  if (!fg) return null;
  let bg: RGBA | RGB | null =
    typeof background === 'string' ? parseColor(background) : { ...background, a: 1 };
  if (!bg) bg = { r: 255, g: 255, b: 255, a: 1 };
  // Flatten a translucent background over white first.
  const bgOpaque: RGB =
    'a' in bg && bg.a < 1
      ? {
          r: Math.round(bg.r * bg.a + 255 * (1 - bg.a)),
          g: Math.round(bg.g * bg.a + 255 * (1 - bg.a)),
          b: Math.round(bg.b * bg.a + 255 * (1 - bg.a)),
        }
      : { r: bg.r, g: bg.g, b: bg.b };
  const a = fg.a;
  const r = Math.round(fg.r * a + bgOpaque.r * (1 - a));
  const g = Math.round(fg.g * a + bgOpaque.g * (1 - a));
  const b = Math.round(fg.b * a + bgOpaque.b * (1 - a));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Adds/replaces the alpha channel of a hex/rgb color; returns an rgba string. */
export function withAlpha(input: string, alpha: number): string {
  const c = parseColor(input);
  const a = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  if (!c) return `rgba(0, 0, 0, ${a})`;
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${Number(a.toFixed(3))})`;
}

function channelLuminance(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance (0..1). Translucent colors are flattened over white. */
export function relativeLuminance(input: string): number | null {
  const opaque = flattenColor(input, palette.white);
  if (!opaque) return null;
  const c = parseColor(opaque);
  if (!c) return null;
  return (
    0.2126 * channelLuminance(c.r) +
    0.7152 * channelLuminance(c.g) +
    0.0722 * channelLuminance(c.b)
  );
}

/**
 * WCAG contrast ratio between two colors (1..21). A translucent foreground
 * (e.g. `onGradientMuted`) is composited over the supplied background.
 * Returns null when either color cannot be parsed.
 */
export function contrastRatio(foreground: string, background: string): number | null {
  const fgRaw = parseColor(foreground);
  const bgRaw = parseColor(background);
  if (!fgRaw || !bgRaw) return null;

  const bgFlattened = flattenColor(background, palette.white);
  if (!bgFlattened) return null;
  const bg = parseColor(bgFlattened);
  if (!bg) return null;

  const fgFlattened = flattenColor(foreground, bg);
  if (!fgFlattened) return null;
  const fg = parseColor(fgFlattened);
  if (!fg) return null;

  const lumFg =
    0.2126 * channelLuminance(fg.r) +
    0.7152 * channelLuminance(fg.g) +
    0.0722 * channelLuminance(fg.b);
  const lumBg =
    0.2126 * channelLuminance(bg.r) +
    0.7152 * channelLuminance(bg.g) +
    0.0722 * channelLuminance(bg.b);

  const lighter = Math.max(lumFg, lumBg);
  const darker = Math.min(lumFg, lumBg);
  return (lighter + 0.05) / (darker + 0.05);
}

/** WCAG AA thresholds. */
export const WCAG_AA_NORMAL_TEXT = 4.5;
export const WCAG_AA_LARGE_TEXT = 3.0;

/** True when `foreground` on `background` meets AA (normal text by default). */
export function meetsContrast(
  foreground: string,
  background: string,
  required: number = WCAG_AA_NORMAL_TEXT,
): boolean {
  const ratio = contrastRatio(foreground, background);
  return ratio !== null && ratio >= required;
}

/** Touch-target guard used by primitives and tests. */
export function isMinTouchTarget(size: number): boolean {
  return typeof size === 'number' && Number.isFinite(size) && size >= MIN_TOUCH_TARGET;
}
