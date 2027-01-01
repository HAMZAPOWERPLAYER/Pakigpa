/**
 * Part 5 shared presentation helpers for the Planner, Trends, Degrees,
 * Scales and Scale Builder screens.
 *
 * Pure data only — no React, no navigation, no store access. The token
 * resolver prefers the additive theme fields the foundation layer may
 * provide, and falls back to the Part 5 palette from the brief so the
 * screens stay correct even before those fields land in `theme.ts`.
 */

import type { Theme } from './theme';
import type { GpaTone } from './gpaTone';
import { formatScaleMax } from './part5PlannerTrends';

export interface Part5Tokens {
  readonly gradientStart: string;
  readonly gradientEnd: string;
  readonly onGradient: string;
  readonly onGradientMuted: string;
  readonly surfaceMuted: string;
  readonly borderStrong: string;
  readonly track: string;
  readonly focusRing: string;
  readonly chartGrid: string;
  readonly chartLine: string;
  readonly chartPoint: string;
}

const LIGHT_FALLBACK: Part5Tokens = {
  gradientStart: '#4338CA',
  gradientEnd: '#6D28D9',
  onGradient: '#FFFFFF',
  onGradientMuted: 'rgba(255,255,255,0.78)',
  surfaceMuted: '#F0EFF8',
  borderStrong: '#D8D6E8',
  track: '#E7E6F0',
  focusRing: '#5142D9',
  chartGrid: '#E7E6F0',
  chartLine: '#5142D9',
  chartPoint: '#0B7F89',
};

const DARK_FALLBACK: Part5Tokens = {
  gradientStart: '#34306E',
  gradientEnd: '#2A2758',
  onGradient: '#F4F3FA',
  onGradientMuted: 'rgba(244,243,250,0.76)',
  surfaceMuted: '#242639',
  borderStrong: '#454861',
  track: '#34364A',
  focusRing: '#A69BFF',
  chartGrid: '#34364A',
  chartLine: '#A69BFF',
  chartPoint: '#53CFD2',
};

type AdditiveColorFields = Partial<Record<keyof Part5Tokens, string>>;

/** Resolves Part 5 additive color tokens with palette-safe fallbacks. */
export function part5Tokens(theme: Theme): Part5Tokens {
  const fallback = theme.isDark ? DARK_FALLBACK : LIGHT_FALLBACK;
  const colors = theme.colors as Theme['colors'] & AdditiveColorFields;
  return {
    gradientStart: colors.gradientStart ?? fallback.gradientStart,
    gradientEnd: colors.gradientEnd ?? fallback.gradientEnd,
    onGradient: colors.onGradient ?? fallback.onGradient,
    onGradientMuted: colors.onGradientMuted ?? fallback.onGradientMuted,
    surfaceMuted: colors.surfaceMuted ?? fallback.surfaceMuted,
    borderStrong: colors.borderStrong ?? fallback.borderStrong,
    track: colors.track ?? fallback.track,
    focusRing: colors.focusRing ?? fallback.focusRing,
    chartGrid: colors.chartGrid ?? fallback.chartGrid,
    chartLine: colors.chartLine ?? fallback.chartLine,
    chartPoint: colors.chartPoint ?? fallback.chartPoint,
  };
}

/** Human label for the active scale range, e.g. "0–4.0" or "0–5.0". */
export function scaleRangeLabel(maxPoints: number): string {
  return `0–${formatScaleMax(maxPoints)}`;
}

/** Signed, tabular-friendly delta, e.g. +0.14 / -0.30 / 0.00. */
export function formatSignedDelta(delta: number): string {
  const rounded = Math.round(delta * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(2)}`;
}

/** Compact number formatting for percentage bands (integers stay integers). */
export function formatBandNumber(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '?';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** Inclusive percentage band label, preserving open-ended bands. */
export function formatBandRange(minPct: number | null, maxPct: number | null): string {
  if (minPct === null && maxPct === null) return 'No band';
  if (minPct === null) return `≤ ${formatBandNumber(maxPct)}%`;
  if (maxPct === null) return `≥ ${formatBandNumber(minPct)}%`;
  return `${formatBandNumber(minPct)}–${formatBandNumber(maxPct)}%`;
}

export interface ToneStatus {
  /** Short visible status word (never color-only). */
  readonly label: string;
  /** Screen-reader / helper explanation of what the tone means. */
  readonly hint: string;
}

/** Text companion to `gpaTone` so GPA status is never conveyed by color alone. */
export function toneStatus(tone: GpaTone): ToneStatus {
  switch (tone) {
    case 'success':
      return { label: 'Strong', hint: 'In the top range of this grading scale.' };
    case 'warning':
      return { label: 'Needs focus', hint: 'Below 62.5% of the scale maximum.' };
    case 'accent':
    default:
      return { label: 'Steady', hint: 'In the middle range of this grading scale.' };
  }
}

export interface BandSegment {
  /** Left offset as a percentage of the 0–100 track. */
  readonly leftPct: number;
  /** Width as a percentage of the track. */
  readonly widthPct: number;
}

const clampPct = (n: number): number => Math.min(100, Math.max(0, n));

/**
 * Geometry for the decorative 0–100 band track. Open-ended bands clamp to
 * the track edge; a minimum visible width keeps narrow bands legible.
 */
export function bandSegment(minPct: number | null, maxPct: number | null): BandSegment {
  const lo = clampPct(minPct ?? 0);
  const hi = clampPct(maxPct ?? 100);
  const left = Math.min(lo, hi);
  const rawWidth = Math.abs(hi - lo);
  const width = Math.min(100 - left, Math.max(1.5, rawWidth));
  return { leftPct: left, widthPct: width };
}

/** Pluralizes a noun with its count, e.g. `pluralize(2, 'course')` → "2 courses". */
export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}
