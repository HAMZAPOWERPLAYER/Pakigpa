/**
 * Pure display formatters shared by Part 5 primitives.
 * No React / React Native imports so they are trivially unit-testable.
 */

import { DEFAULT_MAX_POINTS } from '@/lib/calculator';

/**
 * Compact credit-hours label: 3 -> "3", 3.5 -> "3.5", 3.25 -> "3.25".
 * Dust (NaN/Infinity/negative) safely renders as "0".
 */
export function formatCreditHours(credits: number): string {
  if (typeof credits !== 'number' || !Number.isFinite(credits) || credits <= 0) {
    return '0';
  }
  const rounded = Math.round((credits + Number.EPSILON) * 100) / 100;
  return String(rounded);
}

/** Pluralized count label: `formatCount(1, 'course')` -> "1 course". */
export function formatCount(count: number, singular: string, plural?: string): string {
  const safe = typeof count === 'number' && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const word = safe === 1 ? singular : (plural ?? `${singular}s`);
  return `${safe} ${word}`;
}

/**
 * Compact GPA-scale maximum for labels: 4 -> "4.0", 5 -> "5.00"?
 * Scales conventionally use one decimal (4.0 / 5.0); preserve up to two
 * decimals for unusual scales without trailing-zero noise.
 */
export function formatScaleMax(maxPoints: number): string {
  if (typeof maxPoints !== 'number' || !Number.isFinite(maxPoints) || maxPoints <= 0) {
    // Defensive fallback only — callers derive the real maximum from the
    // active grading scale via `scaleMaxPoints(scale)`.
    return DEFAULT_MAX_POINTS.toFixed(1);
  }
  const rounded = Math.round((maxPoints + Number.EPSILON) * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
}
