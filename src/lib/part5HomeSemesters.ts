import type { CourseResolution, SemesterSummary } from '@/types';
import { DEFAULT_MAX_POINTS, formatGpa, isInProgress, roundTo } from './calculator';
import type { ThemeColors } from './theme';

/**
 * Pure presentation helpers for the Part 5 Home dashboard and semester
 * detail screens. Every value is derived from real stored records — no
 * fictional rankings, percentages or predictions.
 */

export type SemesterStatus = 'empty' | 'in-progress' | 'completed';

/** Empty = no courses; in-progress = at least one ungraded course; else completed. */
export function semesterStatus(summary: SemesterSummary): SemesterStatus {
  if (summary.courses.length === 0) return 'empty';
  return summary.courses.some((r) => isInProgress(r.course)) ? 'in-progress' : 'completed';
}

export function semesterStatusLabel(status: SemesterStatus): string {
  switch (status) {
    case 'in-progress':
      return 'In progress';
    case 'completed':
      return 'Completed';
    default:
      return 'Empty';
  }
}

export interface HomeStats {
  readonly semesterCount: number;
  readonly courseCount: number;
  readonly gradedCourseCount: number;
  readonly inProgressCourseCount: number;
}

export function deriveHomeStats(summaries: readonly SemesterSummary[]): HomeStats {
  let courseCount = 0;
  let gradedCourseCount = 0;
  let inProgressCourseCount = 0;
  for (const s of summaries) {
    for (const r of s.courses) {
      courseCount += 1;
      if (isInProgress(r.course)) inProgressCourseCount += 1;
      else gradedCourseCount += 1;
    }
  }
  return {
    semesterCount: summaries.length,
    courseCount,
    gradedCourseCount,
    inProgressCourseCount,
  };
}

export interface SemesterPerformancePoint {
  readonly id: string;
  readonly name: string;
  readonly term: string | null;
  readonly gpa: number;
  readonly credits: number;
  readonly courseCount: number;
  readonly status: SemesterStatus;
}

export interface PreviousSemesterComparison {
  /** Most recent semester (by sort order) that has a computed GPA. */
  readonly latest: SemesterPerformancePoint;
  /** The graded semester immediately before `latest`, if any. */
  readonly previous: SemesterPerformancePoint | null;
  /** latest.gpa - previous.gpa rounded to 2dp; null when there is no previous. */
  readonly delta: number | null;
}

function toPerformancePoint(summary: SemesterSummary, gpa: number): SemesterPerformancePoint {
  return {
    id: summary.semester.id,
    name: summary.semester.name,
    term: summary.semester.term,
    gpa,
    credits: summary.credits,
    courseCount: summary.courses.length,
    status: semesterStatus(summary),
  };
}

/**
 * Picks the latest graded semester and compares its GPA with the previous
 * graded semester, using the summaries' existing order (earliest → latest).
 * Returns null when no semester has a GPA yet.
 */
export function deriveLatestPerformance(
  summaries: readonly SemesterSummary[],
): PreviousSemesterComparison | null {
  let latest: SemesterPerformancePoint | null = null;
  let previous: SemesterPerformancePoint | null = null;
  for (const s of summaries) {
    if (s.gpa === null || !Number.isFinite(s.gpa)) continue;
    previous = latest;
    latest = toPerformancePoint(s, s.gpa);
  }
  if (latest === null) return null;
  return {
    latest,
    previous,
    delta: previous === null ? null : roundTo(latest.gpa - previous.gpa, 2),
  };
}

/** Text describing the change versus the previous graded semester. */
export function describeGpaDelta(delta: number): string {
  if (!Number.isFinite(delta) || delta === 0) return 'No change from previous semester';
  const sign = delta > 0 ? '+' : '−';
  return `${sign}${Math.abs(delta).toFixed(2)} from previous semester`;
}

export interface CreditProgress {
  readonly earned: number;
  readonly target: number;
  readonly remaining: number;
  /** earned / target clamped to [0, 1]. */
  readonly ratio: number;
}

/**
 * Degree credit progress. Returns null unless the user set a positive
 * target credit total on the active program.
 */
export function deriveCreditProgress(
  totalCredits: number | null | undefined,
  earnedCredits: number,
): CreditProgress | null {
  if (typeof totalCredits !== 'number' || !Number.isFinite(totalCredits) || totalCredits <= 0) {
    return null;
  }
  const earned =
    typeof earnedCredits === 'number' && Number.isFinite(earnedCredits) && earnedCredits > 0
      ? roundTo(earnedCredits, 2)
      : 0;
  return {
    earned,
    target: roundTo(totalCredits, 2),
    remaining: Math.max(0, roundTo(totalCredits - earned, 2)),
    ratio: Math.max(0, Math.min(1, earned / totalCredits)),
  };
}

export type RecentActivityItem =
  | {
      readonly kind: 'semester';
      readonly key: string;
      readonly title: string;
      readonly subtitle: string;
      readonly createdAt: string;
      readonly dateLabel: string;
      readonly semesterId: string;
    }
  | {
      readonly kind: 'course';
      readonly key: string;
      readonly title: string;
      readonly subtitle: string;
      readonly createdAt: string;
      readonly dateLabel: string;
      readonly semesterId: string;
      readonly courseId: string;
    };

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** Formats an ISO timestamp as a short local date, e.g. "Jan 5, 2026". */
export function formatActivityDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function timestamp(iso: string): number {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
}

/**
 * Most recently added semesters/courses, newest first, derived only from
 * stored records and their real `createdAt` timestamps.
 */
export function deriveRecentActivity(
  summaries: readonly SemesterSummary[],
  limit = 3,
): RecentActivityItem[] {
  const items: RecentActivityItem[] = [];
  for (const s of summaries) {
    items.push({
      kind: 'semester',
      key: `semester:${s.semester.id}`,
      title: s.semester.name,
      subtitle: s.semester.term ? `${s.semester.term} · Semester added` : 'Semester added',
      createdAt: s.semester.createdAt,
      dateLabel: formatActivityDate(s.semester.createdAt),
      semesterId: s.semester.id,
    });
    for (const r of s.courses) {
      items.push({
        kind: 'course',
        key: `course:${r.course.id}`,
        title: r.course.name,
        subtitle: `${s.semester.name} · Course added`,
        createdAt: r.course.createdAt,
        dateLabel: formatActivityDate(r.course.createdAt),
        semesterId: s.semester.id,
        courseId: r.course.id,
      });
    }
  }
  const sorted = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const ta = timestamp(a.item.createdAt);
      const tb = timestamp(b.item.createdAt);
      if (ta === tb) return a.index - b.index;
      // Newest first. Invalid timestamps resolve to -Infinity and therefore
      // sink to the end instead of poisoning the subtraction with Infinity.
      return ta > tb ? -1 : 1;
    })
    .map(({ item }) => item);
  const max = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
  return sorted.slice(0, max);
}

export interface SemesterPosition {
  readonly index: number;
  readonly total: number;
  readonly canMoveEarlier: boolean;
  readonly canMoveLater: boolean;
}

/** Position of a semester inside the ordered list, for reorder controls. */
export function semesterPosition(
  summaries: readonly SemesterSummary[],
  semesterId: string,
): SemesterPosition | null {
  const index = summaries.findIndex((s) => s.semester.id === semesterId);
  if (index < 0) return null;
  return {
    index,
    total: summaries.length,
    canMoveEarlier: index > 0,
    canMoveLater: index < summaries.length - 1,
  };
}

/** Compact credit display: 12 → "12", 12.5 → "12.5", dust rounded to 2dp. */
export function formatCreditValue(credits: number): string {
  if (!Number.isFinite(credits)) return '0';
  return String(roundTo(credits, 2));
}

/* ------------------------------------------------------------------ */
/* Part 5 presentation helpers (Home dashboard + Semester detail)     */
/* ------------------------------------------------------------------ */

/**
 * Additive color tokens introduced by the Part 5 foundation theme update.
 * They are optional on the current `ThemeColors` type so screens compile
 * before the foundation agent's theme change lands.
 */
export interface Part5ColorTokens {
  readonly gradientStart: string;
  readonly gradientEnd: string;
  readonly onGradient: string;
  readonly onGradientMuted: string;
  readonly surfaceMuted: string;
  readonly borderStrong: string;
  readonly track: string;
}

type ThemeColorsWithPart5 = ThemeColors & Partial<Part5ColorTokens>;

/**
 * Resolves the additive Part 5 color tokens with safe fallbacks to existing
 * theme tokens. No raw colors are introduced: before the foundation token
 * update lands, the UI degrades onto the current palette, and the exact new
 * tokens take over automatically once present.
 */
export function part5Colors(colors: ThemeColors): Part5ColorTokens {
  const extended = colors as ThemeColorsWithPart5;
  return {
    gradientStart: extended.gradientStart ?? colors.accent,
    gradientEnd: extended.gradientEnd ?? colors.accent,
    onGradient: extended.onGradient ?? colors.accentOn,
    onGradientMuted: extended.onGradientMuted ?? colors.accentOn,
    surfaceMuted: extended.surfaceMuted ?? colors.inputBg,
    borderStrong: extended.borderStrong ?? colors.cardBorder,
    track: extended.track ?? colors.skeleton,
  };
}

/** Scale maximum formatted to two decimals, e.g. 4 → "4.00". */
export function formatScaleMax(maxPoints: number): string {
  const safe =
    typeof maxPoints === 'number' && Number.isFinite(maxPoints) && maxPoints > 0
      ? maxPoints
      : DEFAULT_MAX_POINTS;
  return safe.toFixed(2);
}

/** "12 credits" / "1 credit" using compact credit formatting. */
export function formatCreditLabel(credits: number): string {
  return `${formatCreditValue(credits)} ${credits === 1 ? 'credit' : 'credits'}`;
}

/** "3 courses" / "1 course". */
export function formatCourseLabel(count: number): string {
  return `${count} ${count === 1 ? 'course' : 'courses'}`;
}

/** "2 semesters" / "1 semester". */
export function formatSemesterLabel(count: number): string {
  return `${count} ${count === 1 ? 'semester' : 'semesters'}`;
}

export type CourseStatus = 'in-progress' | 'unresolved' | 'graded';

/** Coarse course state used by row badges and accessibility labels. */
export function courseStatus(resolution: CourseResolution): CourseStatus {
  if (isInProgress(resolution.course)) return 'in-progress';
  if (resolution.unresolved) return 'unresolved';
  return 'graded';
}

/** Marks percentage display with floating-point dust trimmed: 87 → "87%". */
export function formatMarksPct(marksPct: number): string {
  if (!Number.isFinite(marksPct)) return '';
  return `${roundTo(marksPct, 1)}%`;
}

/**
 * The prominent result text for a course row: resolved letter first, then
 * the stored letter, then raw marks, then an em dash. In-progress courses
 * return the localized status phrase.
 */
export function courseGradeText(resolution: CourseResolution): string {
  const course = resolution.course;
  if (isInProgress(course)) return 'In progress';
  if (resolution.matchedLetter) return resolution.matchedLetter;
  if (course.gradeLetter && course.gradeLetter.trim().length > 0) return course.gradeLetter;
  if (course.marksPct !== null && Number.isFinite(course.marksPct)) {
    return formatMarksPct(course.marksPct);
  }
  return '—';
}

/** Secondary result line describing grade-point treatment. */
export function coursePointsText(resolution: CourseResolution): string {
  if (isInProgress(resolution.course)) return 'No grade yet';
  if (resolution.unresolved || resolution.points === null) return 'Not counted in GPA';
  return `${resolution.points.toFixed(2)} grade points`;
}

/** One-line factual summary for a semester card's metadata row. */
export function semesterMetaLine(summary: SemesterSummary): string {
  const parts = [formatCreditLabel(summary.credits), formatCourseLabel(summary.courses.length)];
  const status = semesterStatus(summary);
  if (status === 'in-progress') parts.push('In progress');
  else if (status === 'empty') parts.push('No courses yet');
  return parts.join('  ·  ');
}

/** Rich, screen-reader-friendly label for a semester card. */
export function semesterCardAccessibilityLabel(summary: SemesterSummary): string {
  const status = semesterStatusLabel(semesterStatus(summary));
  const gpaPart = summary.gpa === null ? 'GPA not available yet' : `GPA ${formatGpa(summary.gpa)}`;
  return [
    summary.semester.name,
    summary.semester.term ? `Term ${summary.semester.term}` : null,
    status,
    gpaPart,
    formatCreditLabel(summary.credits),
    formatCourseLabel(summary.courses.length),
  ]
    .filter((part): part is string => typeof part === 'string' && part.length > 0)
    .join('. ');
}

/** Rich, screen-reader-friendly label for a course row. */
export function courseRowAccessibilityLabel(resolution: CourseResolution): string {
  const course = resolution.course;
  const status = courseStatus(resolution);
  const result = (() => {
    switch (status) {
      case 'in-progress':
        return 'In progress, no grade yet';
      case 'unresolved':
        return `Grade ${courseGradeText(resolution)} is not recognized by the active scale and is excluded from GPA`;
      case 'graded':
        return `Grade ${courseGradeText(resolution)}, ${coursePointsText(resolution)}`;
      default:
        return '';
    }
  })();
  return `${course.name}. ${formatCreditLabel(course.creditHours)}. ${result}.`;
}

export interface SemesterCompletion {
  /** Courses carrying any grade input (resolved or not). */
  readonly graded: number;
  readonly total: number;
  /** graded / total, 0 when the semester has no courses. */
  readonly ratio: number;
}

/** Fraction of courses with grade input, for the semester progress strip. */
export function semesterCompletion(summary: SemesterSummary): SemesterCompletion {
  const total = summary.courses.length;
  const graded = summary.courses.filter((r) => !isInProgress(r.course)).length;
  return {
    graded,
    total,
    ratio: total > 0 ? graded / total : 0,
  };
}

export type DeltaDirection = 'up' | 'down' | 'flat';

/** Direction of a GPA delta for icon/color selection. */
export function deltaDirection(delta: number | null | undefined): DeltaDirection {
  if (delta === null || delta === undefined || !Number.isFinite(delta) || delta === 0) {
    return 'flat';
  }
  return delta > 0 ? 'up' : 'down';
}

/** Accessibility label for a recent-activity row. */
export function activityAccessibilityLabel(item: RecentActivityItem): string {
  return [item.title, item.subtitle, item.dateLabel].filter(Boolean).join('. ');
}
