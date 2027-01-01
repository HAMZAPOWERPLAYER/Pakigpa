/**
 * Pure presentation helpers for the Part 5 custom Scale Builder.
 * The save/validation pipeline (Zod schema + band-integrity loop) lives
 * untouched in the route; these helpers only derive inline field messages
 * and static type descriptions for rendering.
 */

import { parseNumber } from './validation';
import type { ScaleKind } from '@/types';

export interface BuilderRowDraft {
  readonly letterText: string;
  readonly pointsText: string;
  readonly minText: string;
  readonly maxText: string;
}

export interface BuilderRowFieldErrors {
  readonly letter: string | null;
  readonly points: string | null;
  readonly min: string | null;
  readonly max: string | null;
}

/**
 * Format-level inline errors for one grade row. Required-field messages
 * only appear after the user has attempted to save (`attempted`), while
 * malformed numbers are reported immediately. This never decides whether
 * the scale saves — `onSave` re-runs the full validation pipeline.
 */
export function builderRowErrors(row: BuilderRowDraft, attempted: boolean): BuilderRowFieldErrors {
  const letter = row.letterText.trim();
  const pointsRaw = row.pointsText.trim();
  const minRaw = row.minText.trim();
  const maxRaw = row.maxText.trim();

  const points = parseNumber(pointsRaw);
  const min = parseNumber(minRaw);
  const max = parseNumber(maxRaw);

  return {
    letter: letter.length === 0 ? (attempted ? 'Letter grade is required.' : null) : null,
    points:
      pointsRaw.length === 0
        ? attempted
          ? 'Points are required.'
          : null
        : points === null
          ? 'Enter a numeric point value.'
          : null,
    min: minRaw.length > 0 && min === null ? 'Use a number, e.g. 50.' : null,
    max: maxRaw.length > 0 && max === null ? 'Use a number, e.g. 100.' : null,
  };
}

/** Human explanation for each scale kind (static educational copy). */
export function builderKindDescription(kind: ScaleKind): string {
  switch (kind) {
    case 'percentage':
      return 'Grades are tied to percentage mark bands.';
    case 'relative':
      return 'Relative or curve-based grade mapping.';
    case 'absolute':
    default:
      return 'Fixed grade points for each letter, e.g. A = 4.00.';
  }
}

/** Display label for the scale-kind selector. */
export function builderKindLabel(kind: ScaleKind): string {
  switch (kind) {
    case 'percentage':
      return 'Percentage bands';
    case 'relative':
      return 'Relative / curve';
    case 'absolute':
    default:
      return 'Absolute points';
  }
}
