import type { CourseResolution, GradingScale } from '@/types';
import { findGradeByLetter, scaleMaxPoints } from './calculator';
import { isFiniteNumber } from './calculatorHelpers';

/**
 * Advanced planning tools — retake simulation, GPA⇄percentage conversion,
 * scholarship cutoff checks. All pure functions, fully guarded math.
 */

/* ------------------------------------------------------------------ */
/* Retake / improvement simulator                                      */
/* ------------------------------------------------------------------ */

export interface RetakeScenario {
  readonly courseId: string;
  readonly courseName: string;
  readonly creditHours: number;
  readonly currentPoints: number | null;
  readonly currentLetter: string | null;
  readonly newLetter: string;
  readonly newPoints: number | null;
}

export interface RetakeResult {
  readonly scenarios: readonly RetakeScenario[];
  readonly currentCgpa: number | null;
  readonly projectedCgpa: number | null;
  readonly delta: number | null;
  /** True when at least one retake improves the CGPA. */
  readonly improves: boolean;
}

/**
 * "What if I retake X and get a better grade?"
 * Replaces the old points of selected courses with the new grade and
 * recomputes the cumulative CGPA over the same total credits.
 */
export function simulateRetakes(
  resolutions: readonly CourseResolution[],
  scale: GradingScale,
  retakes: readonly { courseId: string; newLetter: string }[],
): RetakeResult {
  let credits = 0;
  let points = 0;
  const scenarios: RetakeScenario[] = [];
  const retakeMap = new Map(retakes.map((r) => [r.courseId, r.newLetter]));

  for (const r of resolutions) {
    if (r.points === null || !isFiniteNumber(r.course.creditHours) || r.course.creditHours <= 0) {
      continue;
    }
    credits += r.course.creditHours;
    points += r.points * r.course.creditHours;

    const newLetter = retakeMap.get(r.course.id);
    if (newLetter !== undefined) {
      const newGrade = findGradeByLetter(scale, newLetter);
      scenarios.push({
        courseId: r.course.id,
        courseName: r.course.name,
        creditHours: r.course.creditHours,
        currentPoints: r.points,
        currentLetter: r.matchedLetter ?? r.course.gradeLetter,
        newLetter,
        newPoints: newGrade ? newGrade.points : null,
      });
      if (newGrade) {
        points = points - r.points * r.course.creditHours + newGrade.points * r.course.creditHours;
      }
    }
  }

  const currentCgpa =
    credits > 0
      ? Math.round(
          (resolutions.reduce(
            (acc, r) =>
              r.points !== null && isFiniteNumber(r.course.creditHours) && r.course.creditHours > 0
                ? acc + r.points * r.course.creditHours
                : acc,
            0,
          ) /
            credits) *
            100,
        ) / 100
      : null;
  const projectedCgpa = credits > 0 ? Math.round((points / credits) * 100) / 100 : null;
  const delta =
    currentCgpa !== null && projectedCgpa !== null
      ? Math.round((projectedCgpa - currentCgpa) * 100) / 100
      : null;

  return {
    scenarios,
    currentCgpa,
    projectedCgpa,
    delta,
    improves: delta !== null && delta > 0,
  };
}

/* ------------------------------------------------------------------ */
/* GPA ⇄ percentage conversion                                         */
/* ------------------------------------------------------------------ */

/**
 * Converts a GPA (0 .. active scale maximum) to an indicative percentage
 * using the active scale's band midpoints. Two-way: percentage → best
 * matching grade → its band.
 */
export function gpaToPercentage(gpa: number, scale: GradingScale): number | null {
  const maxPoints = scaleMaxPoints(scale);
  if (!isFiniteNumber(gpa) || gpa < 0 || gpa > maxPoints) return null;
  // Find the grade whose points are closest to the GPA.
  let best = scale.grades[0];
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const g of scale.grades) {
    const diff = Math.abs(g.points - gpa);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = g;
    }
  }
  if (!best) return null;
  // Midpoint of the band (clamped open bands).
  const min = best.minPct ?? 90;
  const max = best.maxPct ?? 100;
  return Math.round(((min + max) / 2) * 10) / 10;
}

export function percentageToGrade(
  pct: number,
  scale: GradingScale,
): { letter: string; points: number } | null {
  if (!isFiniteNumber(pct) || pct < 0 || pct > 100) return null;
  for (const g of scale.grades) {
    const minOk = g.minPct === null || pct >= g.minPct;
    const maxOk = g.maxPct === null || pct <= g.maxPct;
    if (minOk && maxOk) return { letter: g.letter, points: g.points };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Scholarship checker (indicative Pakistani cutoffs)                  */
/* ------------------------------------------------------------------ */

export interface Scholarship {
  readonly id: string;
  readonly name: string;
  readonly minCgpa: number;
  readonly note: string;
}

/** Well-known indicative CGPA thresholds (verify with each provider). */
export const SCHOLARSHIPS: readonly Scholarship[] = [
  { id: 'hec-need', name: 'HEC Need-Based Scholarship', minCgpa: 2.5, note: 'Need-based; CGPA maintenance requirement is typically ~2.5.' },
  { id: 'hec-laptop', name: 'PM/HEC Laptop Scheme', minCgpa: 2.5, note: 'Merit tiers vary by phase; ~2.5 is the common floor.' },
  { id: 'deans-list', name: "Dean's List (typical)", minCgpa: 3.5, note: 'Most Pakistani universities place the Dean\'s List at 3.5+ with no failing grades.' },
  { id: 'merit-75', name: 'Merit Scholarship (75% tier)', minCgpa: 3.75, note: 'Common top-tier merit scholarship threshold.' },
  { id: 'gold-medal', name: 'Gold Medal Contention', minCgpa: 3.9, note: 'Typical requirement for top-of-class honors.' },
];

export interface ScholarshipStatus {
  readonly scholarship: Scholarship;
  readonly eligible: boolean;
  readonly gap: number | null;
}

/**
 * Returns eligibility status for each known cutoff against a CGPA.
 * Published thresholds are 4.0-scale values; for other scales they are
 * scaled proportionally by `maxPoints / 4`.
 */
export function checkScholarships(cgpa: number | null, maxPoints = 4): ScholarshipStatus[] {
  const safeMax = isFiniteNumber(maxPoints) && maxPoints > 0 ? maxPoints : 4;
  const ratio = safeMax / 4;
  if (cgpa === null) {
    return SCHOLARSHIPS.map((s) => ({ scholarship: s, eligible: false, gap: null }));
  }
  return SCHOLARSHIPS.map((s) => {
    const threshold = Math.round(s.minCgpa * ratio * 100) / 100;
    return {
      scholarship: s,
      eligible: cgpa >= threshold,
      gap: Math.round(Math.max(0, threshold - cgpa) * 100) / 100,
    };
  });
}

/** Proximity to the degree's target CGPA (bounded by the scale maximum). */
export function targetProximity(
  cgpa: number | null,
  target: number | null,
  maxPoints = 4,
): { gap: number; achieved: boolean } | null {
  if (cgpa === null) return null;
  const safeMax = isFiniteNumber(maxPoints) && maxPoints > 0 ? maxPoints : 4;
  if (!isFiniteNumber(target) || target <= 0 || target > safeMax) return null;
  const gap = Math.round((target - cgpa) * 100) / 100;
  return { gap, achieved: gap <= 0 };
}

/** Progress toward the total program credits (0..1, guarded). */
export function degreeProgress(
  earnedCredits: number | null,
  totalCredits: number | null,
): number | null {
  if (!isFiniteNumber(earnedCredits) || !isFiniteNumber(totalCredits)) return null;
  if (earnedCredits < 0 || totalCredits <= 0) return null;
  return Math.max(0, Math.min(1, earnedCredits / totalCredits));
}
