/**
 * Encouraging tone coding for GPA values (Part 3 spec): green at 87.5% of
 * the scale maximum, neutral accent 62.5–87.5%, amber below 62.5% — never
 * red/alarming. Defaults to a 4.0 scale; custom 5.0 scales scale thresholds
 * proportionally.
 */
export type GpaTone = 'success' | 'accent' | 'warning';

export function gpaTone(gpa: number | null, maxPoints = 4): GpaTone {
  if (gpa === null) return 'accent';
  const safeMax = Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : 4;
  if (gpa >= safeMax * (3.5 / 4)) return 'success';
  if (gpa >= safeMax * (2.5 / 4)) return 'accent';
  return 'warning';
}
