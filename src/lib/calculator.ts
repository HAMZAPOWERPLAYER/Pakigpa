import type {
  Course,
  CourseResolution,
  CumulativeSummary,
  GradingScale,
  GradeEntry,
  Semester,
  SemesterSummary,
} from '@/types';
import { isFiniteNumber } from './calculatorHelpers';

/**
 * GPA engine — pure functions only.
 *
 * Guarded math rules enforced here:
 *  - Division never happens with a zero or non-finite denominator.
 *  - NaN/Infinity can never be returned to callers; absence of a value is
 *    expressed as `null`.
 *  - Every course grade resolves through the scale; unresolvable grades are
 *    surfaced as `unresolved` and excluded from averages, never silently
 *    averaged as zero.
 *  - Scale bounds are derived from the active scale's maximum points, never
 *    hardcoded to 4.0.
 */

/** Fallback maximum when a scale has no usable positive grade points. */
export const DEFAULT_MAX_POINTS = 4;

/** Highest grade points offered by a grading scale (e.g. 4.0 or 5.0). */
export function scaleMaxPoints(scale: GradingScale): number {
  let max = 0;
  for (const g of scale.grades) {
    if (isFiniteNumber(g.points) && g.points > max) max = g.points;
  }
  return max > 0 ? max : DEFAULT_MAX_POINTS;
}

/** Round half-up to `dp` decimal places on finite numbers only. */
export function roundTo(value: number, dp: number): number {
  if (!isFiniteNumber(value) || !Number.isInteger(dp) || dp < 0 || dp > 6) {
    return 0;
  }
  const f = 10 ** dp;
  return Math.round((value + Number.EPSILON) * f) / f;
}

/** Case/space-insensitive letter comparison ("b+" matches "B+"). */
export function normalizeLetter(letter: string): string {
  return letter.trim().toUpperCase().replace(/\s+/g, '');
}

export function findGradeByLetter(
  scale: GradingScale,
  letter: string,
): GradeEntry | null {
  const needle = normalizeLetter(letter);
  if (needle.length === 0) return null;
  return scale.grades.find((g) => normalizeLetter(g.letter) === needle) ?? null;
}

export function findGradeByPct(
  scale: GradingScale,
  pct: number,
): GradeEntry | null {
  if (!isFiniteNumber(pct)) return null;
  const v = Math.min(100, Math.max(0, pct));
  for (const g of scale.grades) {
    const minOk = g.minPct === null || v >= g.minPct;
    const maxOk = g.maxPct === null || v <= g.maxPct;
    if (minOk && maxOk) return g;
  }
  // Band gap safety: pick the closest grade below the value.
  const below = [...scale.grades]
    .filter((g) => g.minPct !== null && v > g.minPct)
    .sort((a, b) => (b.minPct ?? 0) - (a.minPct ?? 0));
  return below[0] ?? null;
}

/**
 * True when a course has no grade input at all — the user has marked it
 * as in-progress (or simply not graded it yet). Such courses appear in
 * lists but are excluded from every GPA calculation.
 */
export function isInProgress(course: Course): boolean {
  const hasLetter = course.gradeLetter !== null && course.gradeLetter.trim().length > 0;
  return course.marksPct === null && !hasLetter;
}

/**
 * Resolve the grade points for a course.
 * Marks entry wins when both are present (user explicitly typed marks).
 * In-progress courses resolve to null points without being flagged as
 * unresolved errors.
 */
export function resolveCourse(
  course: Course,
  scale: GradingScale,
): CourseResolution {
  if (isInProgress(course)) {
    return { course, points: null, matchedLetter: null, unresolved: false };
  }
  if (course.marksPct !== null && isFiniteNumber(course.marksPct)) {
    const g = findGradeByPct(scale, course.marksPct);
    if (g) {
      return { course, points: g.points, matchedLetter: g.letter, unresolved: false };
    }
  }
  if (course.gradeLetter !== null && course.gradeLetter.trim().length > 0) {
    const g = findGradeByLetter(scale, course.gradeLetter);
    if (g) {
      return { course, points: g.points, matchedLetter: g.letter, unresolved: false };
    }
  }
  return { course, points: null, matchedLetter: null, unresolved: true };
}

/** A course counts toward GPA only if it has resolvable points and credits > 0. */
function isGradable(r: CourseResolution): boolean {
  return r.points !== null && isFiniteNumber(r.course.creditHours) && r.course.creditHours > 0;
}

export function computeSemesterSummary(
  semester: Semester,
  courses: readonly Course[],
  scale: GradingScale,
): SemesterSummary {
  const resolutions = courses.map((c) => resolveCourse(c, scale));
  let creditPoints = 0;
  let credits = 0;
  let unresolvedCount = 0;
  for (const r of resolutions) {
    if (!isGradable(r) || r.points === null) {
      if (r.unresolved) unresolvedCount += 1;
      continue;
    }
    credits += r.course.creditHours;
    creditPoints += r.points * r.course.creditHours;
  }
  const gpa = credits > 0 ? roundTo(creditPoints / credits, 2) : null;
  return { semester, courses: resolutions, credits: roundTo(credits, 2), gpa, unresolvedCount };
}

export function computeCumulative(
  summaries: readonly SemesterSummary[],
): CumulativeSummary {
  let creditPoints = 0;
  let credits = 0;
  for (const s of summaries) {
    for (const r of s.courses) {
      if (!isGradable(r) || r.points === null) continue;
      credits += r.course.creditHours;
      creditPoints += r.points * r.course.creditHours;
    }
  }
  return {
    degrees: summaries,
    totalCredits: roundTo(credits, 2),
    gpa: credits > 0 ? roundTo(creditPoints / credits, 2) : null,
  };
}

/* ------------------------------------------------------------------ */
/* What-if projection                                                  */
/* ------------------------------------------------------------------ */

export interface ProjectionInput {
  /** Completed courses (already graded). */
  readonly completed: readonly CourseResolution[];
  /** Planned/remaining courses with expected grade points. */
  readonly planned: readonly { readonly creditHours: number; readonly points: number }[];
  /** Maximum points supported by the active scale (defaults to 4.0). */
  readonly maxPoints?: number;
}

/** Normalizes an optional max-points argument to a positive finite bound. */
function resolveMaxPoints(maxPoints: number | undefined): number {
  return isFiniteNumber(maxPoints) && maxPoints > 0 ? maxPoints : DEFAULT_MAX_POINTS;
}

/**
 * "If I get X in my remaining courses, what will my CGPA be?"
 * Returns null when there is no gradable credit at all (never NaN).
 */
export function projectCgpa(input: ProjectionInput): number | null {
  const maxPoints = resolveMaxPoints(input.maxPoints);
  let creditPoints = 0;
  let credits = 0;
  for (const r of input.completed) {
    if (!isGradable(r) || r.points === null) continue;
    credits += r.course.creditHours;
    creditPoints += r.points * r.course.creditHours;
  }
  for (const p of input.planned) {
    if (!isFiniteNumber(p.creditHours) || p.creditHours <= 0) continue;
    if (!isFiniteNumber(p.points) || p.points < 0 || p.points > maxPoints) continue;
    credits += p.creditHours;
    creditPoints += p.points * p.creditHours;
  }
  return credits > 0 ? roundTo(creditPoints / credits, 2) : null;
}

export interface TargetPlan {
  readonly kind: 'achieved' | 'reachable' | 'impossible';
  /** Required average, clamped to [0, maxPoints]; meaningful for reachable/impossible. */
  readonly needed: number;
}

/**
 * Target feasibility with scale-aware bounds. Returns null for invalid or
 * insufficient inputs. `impossible` means the target requires more than the
 * scale's maximum average across remaining credits.
 */
export function planTarget(
  currentPoints: number,
  currentCredits: number,
  remainingCredits: number,
  target: number,
  maxPoints: number = DEFAULT_MAX_POINTS,
): TargetPlan | null {
  if (
    !isFiniteNumber(currentPoints) ||
    !isFiniteNumber(currentCredits) ||
    !isFiniteNumber(remainingCredits) ||
    !isFiniteNumber(target) ||
    !isFiniteNumber(maxPoints) ||
    maxPoints <= 0
  ) {
    return null;
  }
  if (currentCredits <= 0 || remainingCredits <= 0) return null;
  if (target < 0 || target > maxPoints) return null;
  const neededRaw = (target * (currentCredits + remainingCredits) - currentPoints) / remainingCredits;
  if (!isFiniteNumber(neededRaw)) return null;
  if (neededRaw <= 0) return { kind: 'achieved', needed: 0 };
  if (neededRaw > maxPoints) return { kind: 'impossible', needed: maxPoints };
  return { kind: 'reachable', needed: roundTo(neededRaw, 2) };
}

/**
 * CGPA needed across remaining credits to reach a target, given current
 * quality points over current credits. Clamped to [0, maxPoints].
 * Returns null for invalid inputs or an out-of-range target.
 */
export function requiredAverage(
  currentPoints: number,
  currentCredits: number,
  remainingCredits: number,
  target: number,
  maxPoints: number = DEFAULT_MAX_POINTS,
): number | null {
  const plan = planTarget(currentPoints, currentCredits, remainingCredits, target, maxPoints);
  return plan ? plan.needed : null;
}

/** Totals over completed (graded) courses — planner input. */
export function completedTotals(
  resolutions: readonly CourseResolution[],
): { credits: number; points: number } {
  let credits = 0;
  let points = 0;
  for (const r of resolutions) {
    if (!isGradable(r) || r.points === null) continue;
    credits += r.course.creditHours;
    points += r.points * r.course.creditHours;
  }
  return { credits: roundTo(credits, 2), points: roundTo(points, 4) };
}

/** Formats GPA for display; `null` renders as an em dash, never "NaN". */
export function formatGpa(gpa: number | null): string {
  return gpa === null ? '—' : gpa.toFixed(2);
}
