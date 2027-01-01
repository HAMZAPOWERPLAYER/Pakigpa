import type { GradingScale, SemesterSummary } from '@/types';
import { DEFAULT_MAX_POINTS, findGradeByLetter, roundTo } from './calculator';
import { parseCreditHours, parseNumber } from './validation';

/**
 * Pure presentation helpers for the Part 5 planner/trends screens.
 * Everything here is derived strictly from real academic data — no invented
 * rankings, percentages or hardcoded 4.0 assumptions.
 */

export interface GradedSemester {
  readonly id: string;
  readonly name: string;
  readonly gpa: number;
  readonly credits: number;
}

export interface TrendInsights {
  /** Chart points in chronological order: [semester name, GPA]. */
  readonly chartPoints: readonly (readonly [string, number])[];
  readonly graded: readonly GradedSemester[];
  readonly totalSemesters: number;
  readonly gradedSemesters: number;
  readonly best: GradedSemester | null;
  readonly latest: GradedSemester | null;
  readonly lowest: GradedSemester | null;
  readonly unresolvedCount: number;
  /** Sum of credits counted toward GPA in graded semesters. */
  readonly gradedCredits: number;
  readonly scaleMaximum: number;
  /** Latest graded GPA minus first graded GPA (only with 2+ graded semesters). */
  readonly trendDelta: number | null;
  /** 0..1 progress toward the degree's saved total credit requirement. */
  readonly creditProgress: number | null;
  /** Remaining credits toward the saved degree requirement. */
  readonly creditsRemaining: number | null;
  /** Per graded semester: GPA delta versus the preceding graded semester. */
  readonly deltasBySemesterId: Readonly<Record<string, number | null>>;
  /** Screen-reader friendly sentence describing the whole chart. */
  readonly summary: string;
}

/** Formats a scale maximum without truncating decimal precision (4→"4.0", 4.25→"4.25"). */
export function formatScaleMax(maxPoints: number): string {
  const safe = Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : DEFAULT_MAX_POINTS;
  return Number.isInteger(safe) ? safe.toFixed(1) : String(safe);
}

export function buildTrendInsights(
  summaries: readonly SemesterSummary[],
  maxPoints: number,
  degreeTotalCredits: number | null,
): TrendInsights {
  const scaleMaximum =
    Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : DEFAULT_MAX_POINTS;
  const graded: GradedSemester[] = [];
  const deltasBySemesterId: Record<string, number | null> = {};
  let unresolvedCount = 0;
  let gradedCredits = 0;

  for (const summary of summaries) {
    unresolvedCount += summary.unresolvedCount;
    if (summary.gpa === null) continue;
    const entry: GradedSemester = {
      id: summary.semester.id,
      name: summary.semester.name.trim().length > 0 ? summary.semester.name.trim() : 'Untitled semester',
      gpa: summary.gpa,
      credits: summary.credits,
    };
    const previous = graded[graded.length - 1];
    deltasBySemesterId[entry.id] =
      previous === undefined ? null : roundTo(entry.gpa - previous.gpa, 2);
    graded.push(entry);
    gradedCredits += summary.credits;
  }

  gradedCredits = roundTo(gradedCredits, 2);

  let best: GradedSemester | null = null;
  let lowest: GradedSemester | null = null;
  for (const entry of graded) {
    // Strict comparisons keep the earliest semester on ties (deterministic).
    if (best === null || entry.gpa > best.gpa) best = entry;
    if (lowest === null || entry.gpa < lowest.gpa) lowest = entry;
  }
  const latest = graded.length > 0 ? graded[graded.length - 1] ?? null : null;
  const first = graded.length > 0 ? graded[0] ?? null : null;
  const trendDelta =
    graded.length >= 2 && latest !== null && first !== null
      ? roundTo(latest.gpa - first.gpa, 2)
      : null;

  let creditProgress: number | null = null;
  let creditsRemaining: number | null = null;
  if (
    degreeTotalCredits !== null &&
    Number.isFinite(degreeTotalCredits) &&
    degreeTotalCredits > 0
  ) {
    creditProgress = Math.min(1, Math.max(0, gradedCredits / degreeTotalCredits));
    creditsRemaining = roundTo(Math.max(0, degreeTotalCredits - gradedCredits), 2);
  }

  const maxLabel = formatScaleMax(scaleMaximum);
  const chartPoints: (readonly [string, number])[] = graded.map((entry) => [
    entry.name,
    entry.gpa,
  ]);
  const summary =
    graded.length === 0
      ? `No graded semesters yet. GPA chart uses a 0 to ${maxLabel} scale.`
      : `GPA trend on a 0 to ${maxLabel} scale across ${graded.length} graded ${
          graded.length === 1 ? 'semester' : 'semesters'
        }: ${graded
          .map((entry) => `${entry.name} ${entry.gpa.toFixed(2)}`)
          .join(', ')}.`;

  return {
    chartPoints,
    graded,
    totalSemesters: summaries.length,
    gradedSemesters: graded.length,
    best,
    latest,
    lowest,
    unresolvedCount,
    gradedCredits,
    scaleMaximum,
    trendDelta,
    creditProgress,
    creditsRemaining,
    deltasBySemesterId,
    summary,
  };
}

/* ------------------------------------------------------------------ */
/* Planner: row validation + target-finder presentation                */
/* ------------------------------------------------------------------ */

export interface PlannerRowInput {
  readonly id: string;
  readonly creditHoursText: string;
  readonly letter: string | null;
}

export interface PlannerRowErrors {
  readonly credit: string | null;
  readonly grade: string | null;
}

export interface ResolvedPlannerRows {
  /** Valid rows in projection-engine shape (same contract as before). */
  readonly planned: { readonly creditHours: number; readonly points: number }[];
  /** Per-row inline field errors; nulls mean "no error". */
  readonly errors: Record<string, PlannerRowErrors>;
  /** Number of rows that contributed to the projection. */
  readonly validCount: number;
}

/**
 * Validates planner rows using the exact same parsing, grade lookup and
 * messages as the original screen memo. Empty rows are ignored silently;
 * partially filled rows get field-specific errors. A row only contributes
 * to `planned` when BOTH credits and grade resolve.
 */
export function resolvePlannerRows(
  rows: readonly PlannerRowInput[],
  scale: GradingScale,
): ResolvedPlannerRows {
  const planned: { creditHours: number; points: number }[] = [];
  const errors: Record<string, PlannerRowErrors> = {};

  for (const row of rows) {
    const isEmpty = row.creditHoursText.trim().length === 0 && row.letter === null;
    if (isEmpty) {
      errors[row.id] = { credit: null, grade: null };
      continue;
    }

    const credits = parseCreditHours(row.creditHoursText);
    const creditError = credits.success
      ? null
      : (credits.error.fieldErrors?.creditHours ?? 'Enter valid credit hours');

    const grade = row.letter ? findGradeByLetter(scale, row.letter) : null;
    const gradeError = grade ? null : 'Pick an expected grade';

    errors[row.id] = { credit: creditError, grade: gradeError };

    if (credits.success && grade) {
      planned.push({ creditHours: credits.data, points: grade.points });
    }
  }

  return { planned, errors, validCount: planned.length };
}

/**
 * Inline helper for the target finder inputs. Returns a message only for
 * malformed / out-of-range text; returns null when the fields are empty or
 * numerically valid (the calculation itself stays in `planTarget`).
 */
export function targetInputHint(
  targetText: string,
  remainingText: string,
  maxPoints: number,
): string | null {
  const targetRaw = targetText.trim();
  if (targetRaw.length > 0) {
    const target = parseNumber(targetRaw);
    if (target === null) return 'Target CGPA must be a number.';
    if (target < 0 || target > maxPoints) {
      return `Target must be between 0.00 and ${formatScaleMax(maxPoints)}.`;
    }
  }

  const remainingRaw = remainingText.trim();
  if (remainingRaw.length > 0) {
    const remaining = parseNumber(remainingRaw);
    if (remaining === null) return 'Remaining credits must be a number.';
    if (remaining <= 0) return 'Remaining credits must be greater than zero.';
  }

  return null;
}

/** True when both target-finder fields hold valid, in-range numbers. */
export function targetInputsValid(
  targetText: string,
  remainingText: string,
  maxPoints: number,
): boolean {
  const target = parseNumber(targetText);
  const remaining = parseNumber(remainingText);
  return (
    target !== null &&
    target >= 0 &&
    target <= maxPoints &&
    remaining !== null &&
    remaining > 0
  );
}

/** Screen-reader sentence for the planner's projected-CGPA hero. */
export function plannerProjectionSummary(input: {
  readonly projected: number | null;
  readonly currentCgpa: number | null;
  readonly delta: number | null;
  readonly plannedCount: number;
  readonly plannedCredits: number;
  readonly completedCredits: number;
  readonly maxPoints: number;
}): string {
  const projectedText = input.projected === null ? 'not enough data' : input.projected.toFixed(2);
  const currentText = input.currentCgpa === null ? 'unavailable' : input.currentCgpa.toFixed(2);
  const deltaText =
    input.delta === null || input.plannedCount === 0
      ? ''
      : ` That is ${input.delta >= 0 ? 'an increase of' : 'a decrease of'} ${Math.abs(input.delta).toFixed(2)} compared with the current CGPA of ${currentText}.`;
  return `Projected CGPA ${projectedText} on a 0 to ${formatScaleMax(input.maxPoints)} scale, based on ${input.completedCredits.toFixed(1)} completed credits and ${input.plannedCount} planned ${input.plannedCount === 1 ? 'course' : 'courses'} worth ${input.plannedCredits.toFixed(1)} credits.${deltaText}`;
}
