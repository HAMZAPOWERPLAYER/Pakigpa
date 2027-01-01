import {
  DEFAULT_MAX_POINTS,
  computeSemesterSummary,
  planTarget,
  projectCgpa,
  requiredAverage,
  resolveCourse,
  scaleMaxPoints,
} from '../../src/lib/calculator';
import { getBuiltinScale } from '../../src/lib/builtinScales';
import { gpaTone } from '../../src/lib/gpaTone';
import {
  SCHOLARSHIPS,
  checkScholarships,
  gpaToPercentage,
  targetProximity,
} from '../../src/lib/advanced';
import type { ScholarshipStatus } from '../../src/lib/advanced';
import type { Course, GradeEntry, GradingScale, Semester } from '../../src/types';

const hec = getBuiltinScale('builtin-hec');
if (!hec) throw new Error('HEC scale missing');

const entry = (
  id: string,
  letter: string,
  points: number,
  minPct: number | null,
  maxPct: number | null,
): GradeEntry => ({ id, letter, points, minPct, maxPct });

const makeScale = (grades: readonly GradeEntry[], id = 'custom-5'): GradingScale => ({
  id,
  name: 'Custom Scale',
  university: null,
  kind: 'absolute',
  isBuiltin: false,
  grades,
  note: null,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const scale5 = makeScale([
  entry('g-a', 'A', 5, 90, null),
  entry('g-b', 'B', 4, 80, 89.99),
  entry('g-c', 'C', 3, 70, 79.99),
  entry('g-f', 'F', 0, 0, 69.99),
]);

const semester = (id: string, sortOrder = 1): Semester => ({
  id,
  degreeId: 'deg-1',
  name: `Semester ${sortOrder}`,
  term: null,
  sortOrder,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const course = (
  id: string,
  semesterId: string,
  creditHours: number,
  gradeLetter: string | null,
  marksPct: number | null = null,
  sortOrder = 1,
): Course => ({
  id,
  semesterId,
  name: `Course ${id}`,
  creditHours,
  gradeLetter,
  marksPct,
  sortOrder,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const byScholarshipId = (
  statuses: readonly ScholarshipStatus[],
): Map<string, ScholarshipStatus> => new Map(statuses.map((s) => [s.scholarship.id, s]));

describe('scaleMaxPoints', () => {
  it('reads the highest grade points from built-in and custom scales', () => {
    expect(DEFAULT_MAX_POINTS).toBe(4);
    expect(scaleMaxPoints(hec)).toBe(4);
    expect(scaleMaxPoints(scale5)).toBe(5);
  });

  it('ignores non-finite and negative grade points', () => {
    const weird = makeScale(
      [
        entry('g1', 'A', 3, 80, null),
        entry('g2', 'B', Number.NaN, 70, 79.99),
        entry('g3', 'C', Number.POSITIVE_INFINITY, 60, 69.99),
        entry('g4', 'D', -2, 0, 59.99),
      ],
      'weird',
    );
    expect(scaleMaxPoints(weird)).toBe(3);
  });

  it('falls back to 4 when no positive points exist', () => {
    const zeroOnly = makeScale([entry('g1', 'F', 0, 0, null)], 'zero-only');
    const negativeOnly = makeScale([entry('g1', 'F', -2, 0, null)], 'negative-only');
    const empty = makeScale([], 'empty');
    expect(scaleMaxPoints(zeroOnly)).toBe(4);
    expect(scaleMaxPoints(negativeOnly)).toBe(4);
    expect(scaleMaxPoints(empty)).toBe(4);
  });
});

describe('computeSemesterSummary on a 5.0 scale', () => {
  it('computes GPA from 5-point grades and counts only unresolved grades', () => {
    const s = semester('s1');
    const courses = [
      course('c1', 's1', 3, 'A'),
      course('c2', 's1', 3, 'B'),
      course('c3', 's1', 3, 'Q'),
      course('c4', 's1', 3, null),
    ];
    const summary = computeSemesterSummary(s, courses, scale5);
    expect(summary.gpa).toBe(4.5);
    expect(summary.credits).toBe(6);
    expect(summary.unresolvedCount).toBe(1);
    expect(summary.courses).toHaveLength(4);
    expect(summary.courses[3]?.unresolved).toBe(false);
    expect(summary.courses[3]?.points).toBeNull();
  });
});

describe('projectCgpa scale awareness', () => {
  it('accepts and includes planned courses up to a 5.0 maximum', () => {
    const completed = [resolveCourse(course('c1', 's1', 3, 'B'), scale5)];
    const planned = [{ creditHours: 3, points: 5 }];
    // (4 × 3 + 5 × 3) / 6 = 4.5
    expect(projectCgpa({ completed, planned, maxPoints: 5 })).toBe(4.5);
  });

  it('ignores planned points above maxPoints on a 5.0 scale', () => {
    const completed = [resolveCourse(course('c1', 's1', 3, 'A'), scale5)];
    const planned = [{ creditHours: 3, points: 6 }];
    expect(projectCgpa({ completed, planned, maxPoints: 5 })).toBe(5);
  });

  it('defaults maxPoints to 4 for planned courses while still counting completed 5.0 grades', () => {
    const completed = [resolveCourse(course('c1', 's1', 3, 'A'), scale5)];
    const planned = [{ creditHours: 3, points: 4.5 }];
    expect(projectCgpa({ completed, planned })).toBe(5);
    expect(projectCgpa({ completed, planned, maxPoints: 0 })).toBe(5);
    expect(projectCgpa({ completed, planned, maxPoints: Number.NaN })).toBe(5);
  });
});

describe('planTarget / requiredAverage scale awareness', () => {
  it('allows targets above 4.0 when maxPoints is 5', () => {
    // (4.5 × 20 - 42) / 10 = 4.8
    expect(planTarget(42, 10, 10, 4.5, 5)).toEqual({ kind: 'reachable', needed: 4.8 });
    expect(requiredAverage(42, 10, 10, 4.5, 5)).toBe(4.8);
  });

  it('rejects targets above 4.0 on the default 4.0 scale', () => {
    expect(planTarget(30, 10, 10, 4.5)).toBeNull();
    expect(planTarget(30, 10, 10, 4.5, 4)).toBeNull();
    expect(requiredAverage(30, 10, 10, 4.5)).toBeNull();
  });

  it('clamps impossible targets to maxPoints', () => {
    // 10 credits at 1.0, 1 remaining, target 5.0 → needs 45 across remaining credit.
    expect(planTarget(10, 10, 1, 5, 5)).toEqual({ kind: 'impossible', needed: 5 });
    expect(requiredAverage(10, 10, 1, 5, 5)).toBe(5);
    expect(planTarget(10, 10, 1, 4)).toEqual({ kind: 'impossible', needed: 4 });
    expect(requiredAverage(10, 10, 1, 4)).toBe(4);
  });

  it('reports achieved when already above the target', () => {
    // (4 × 12 - 50) / 2 = -1 → already achieved
    expect(planTarget(50, 10, 2, 4, 5)).toEqual({ kind: 'achieved', needed: 0 });
    expect(requiredAverage(50, 10, 2, 4, 5)).toBe(0);
    // Exact boundary: (4 × 12 - 48) / 2 = 0
    expect(planTarget(48, 10, 2, 4, 5)).toEqual({ kind: 'achieved', needed: 0 });
  });

  it('rounds the needed average to 2 decimal places', () => {
    // (3.2 × 13 - 30) / 3 = 3.8666... → 3.87
    expect(planTarget(30, 10, 3, 3.2, 4)).toEqual({ kind: 'reachable', needed: 3.87 });
    expect(requiredAverage(30, 10, 3, 3.2, 4)).toBe(3.87);
  });

  it('returns null for invalid inputs', () => {
    expect(planTarget(Number.NaN, 10, 10, 3.5, 4)).toBeNull();
    expect(planTarget(Number.POSITIVE_INFINITY, 10, 10, 3.5, 4)).toBeNull();
    expect(planTarget(30, 0, 10, 3.5, 4)).toBeNull();
    expect(planTarget(30, -1, 10, 3.5, 4)).toBeNull();
    expect(planTarget(30, 10, 0, 3.5, 4)).toBeNull();
    expect(planTarget(30, 10, -1, 3.5, 4)).toBeNull();
    expect(planTarget(30, 10, 10, Number.NaN, 4)).toBeNull();
    expect(planTarget(30, 10, 10, Number.POSITIVE_INFINITY, 4)).toBeNull();
    expect(planTarget(30, 10, 10, -0.5, 4)).toBeNull();
    expect(planTarget(30, 10, 10, 3.5, 0)).toBeNull();
    expect(planTarget(30, 10, 10, 3.5, -4)).toBeNull();
    expect(planTarget(30, 10, 10, 3.5, Number.NaN)).toBeNull();

    expect(requiredAverage(Number.NaN, 10, 10, 3.5, 4)).toBeNull();
    expect(requiredAverage(30, 0, 10, 3.5, 4)).toBeNull();
    expect(requiredAverage(30, 10, 0, 3.5, 4)).toBeNull();
    expect(requiredAverage(30, 10, 10, 5)).toBeNull();
    expect(requiredAverage(30, 10, 10, 3.5, 0)).toBeNull();
  });
});

describe('gpaTone', () => {
  it('uses proportional thresholds on a 5.0 scale', () => {
    // success >= 5 × 0.875 = 4.375; accent >= 5 × 0.625 = 3.125
    expect(gpaTone(4.5, 5)).toBe('success');
    expect(gpaTone(4.375, 5)).toBe('success');
    expect(gpaTone(4.3, 5)).toBe('accent');
    expect(gpaTone(3.125, 5)).toBe('accent');
    expect(gpaTone(3.12, 5)).toBe('warning');
  });

  it('keeps the default 4.0 thresholds unchanged', () => {
    expect(gpaTone(4, 4)).toBe('success');
    expect(gpaTone(3.5, 4)).toBe('success');
    expect(gpaTone(3.49, 4)).toBe('accent');
    expect(gpaTone(2.5, 4)).toBe('accent');
    expect(gpaTone(2.49, 4)).toBe('warning');
    expect(gpaTone(3.5)).toBe('success');
  });

  it('returns accent for null and falls back to 4.0 for invalid maxPoints', () => {
    expect(gpaTone(null)).toBe('accent');
    expect(gpaTone(null, 5)).toBe('accent');
    expect(gpaTone(3.5, 0)).toBe('success');
    expect(gpaTone(3.5, -2)).toBe('success');
    expect(gpaTone(3.5, Number.NaN)).toBe('success');
    expect(gpaTone(3.5, Number.POSITIVE_INFINITY)).toBe('success');
    expect(gpaTone(2.4, 0)).toBe('warning');
  });
});

describe('gpaToPercentage', () => {
  it('uses band midpoints on a 5.0 scale and accepts GPAs above 4.0', () => {
    expect(gpaToPercentage(5, scale5)).toBe(95);
    expect(gpaToPercentage(4.5, scale5)).toBe(95);
    expect(gpaToPercentage(4, scale5)).toBe(85);
    expect(gpaToPercentage(3, scale5)).toBe(75);
    expect(gpaToPercentage(0, scale5)).toBe(35);
  });

  it('keeps 4.0-scale bounds for built-in HEC and rejects values above it', () => {
    expect(gpaToPercentage(4, hec)).toBe(92.5);
    expect(gpaToPercentage(3.5, hec)).toBe(82.5);
    expect(gpaToPercentage(3, hec)).toBe(73);
    expect(gpaToPercentage(4.5, hec)).toBeNull();
    expect(gpaToPercentage(5, hec)).toBeNull();
  });

  it('rejects non-finite or out-of-range GPAs and empty scales', () => {
    expect(gpaToPercentage(-0.01, scale5)).toBeNull();
    expect(gpaToPercentage(5.01, scale5)).toBeNull();
    expect(gpaToPercentage(Number.NaN, scale5)).toBeNull();
    expect(gpaToPercentage(Number.POSITIVE_INFINITY, scale5)).toBeNull();
    expect(gpaToPercentage(Number.NEGATIVE_INFINITY, scale5)).toBeNull();
    expect(gpaToPercentage(3, makeScale([], 'empty-scale'))).toBeNull();
  });
});

describe('checkScholarships', () => {
  it('scales published 4.0 cutoffs proportionally for a 5.0 scale', () => {
    const statuses = checkScholarships(4.5, 5);
    expect(statuses).toHaveLength(SCHOLARSHIPS.length);
    const map = byScholarshipId(statuses);
    // Thresholds × 1.25: 3.13, 4.38, 4.69, 4.88
    expect(map.get('hec-need')).toMatchObject({ eligible: true, gap: 0 });
    expect(map.get('deans-list')).toMatchObject({ eligible: true, gap: 0 });
    expect(map.get('merit-75')).toMatchObject({ eligible: false, gap: 0.19 });
    expect(map.get('gold-medal')).toMatchObject({ eligible: false, gap: 0.38 });
    expect(byScholarshipId(checkScholarships(4.37, 5)).get('deans-list')).toMatchObject({
      eligible: false,
      gap: 0.01,
    });
  });

  it('keeps default 4.0 thresholds and handles null CGPA', () => {
    const map = byScholarshipId(checkScholarships(3.5));
    expect(map.get('hec-need')).toMatchObject({ eligible: true, gap: 0 });
    expect(map.get('deans-list')).toMatchObject({ eligible: true, gap: 0 });
    expect(map.get('merit-75')).toMatchObject({ eligible: false, gap: 0.25 });
    expect(map.get('gold-medal')).toMatchObject({ eligible: false, gap: 0.4 });

    const nullStatuses = checkScholarships(null, 5);
    expect(nullStatuses).toHaveLength(SCHOLARSHIPS.length);
    for (const status of nullStatuses) {
      expect(status.eligible).toBe(false);
      expect(status.gap).toBeNull();
    }
  });

  it('falls back to a 4.0 maximum for invalid maxPoints', () => {
    for (const badMax of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const map = byScholarshipId(checkScholarships(3.5, badMax));
      expect(map.get('deans-list')).toMatchObject({ eligible: true, gap: 0 });
      expect(map.get('merit-75')).toMatchObject({ eligible: false, gap: 0.25 });
    }
  });
});

describe('targetProximity', () => {
  it('compares against targets on a 5.0 scale', () => {
    expect(targetProximity(4.5, 4.8, 5)).toEqual({ gap: 0.3, achieved: false });
    expect(targetProximity(4.9, 4.5, 5)).toEqual({ gap: -0.4, achieved: true });
    expect(targetProximity(5, 5, 5)).toEqual({ gap: 0, achieved: true });
    expect(targetProximity(3.333, 3.5)).toEqual({ gap: 0.17, achieved: false });
  });

  it('rejects targets above the active scale maximum', () => {
    expect(targetProximity(3.5, 4.5)).toBeNull();
    expect(targetProximity(3.5, 4.5, 4)).toBeNull();
    expect(targetProximity(3.5, 4.5, 5)).toEqual({ gap: 1, achieved: false });
  });

  it('returns null for missing or invalid inputs and falls back to a 4.0 maximum', () => {
    expect(targetProximity(null, 3.5)).toBeNull();
    expect(targetProximity(null, 4.5, 5)).toBeNull();
    expect(targetProximity(3.5, null)).toBeNull();
    expect(targetProximity(3.5, 0)).toBeNull();
    expect(targetProximity(3.5, -1)).toBeNull();
    expect(targetProximity(3.5, Number.NaN)).toBeNull();
    expect(targetProximity(3.5, Number.POSITIVE_INFINITY)).toBeNull();
    expect(targetProximity(3.5, 4.5, 0)).toBeNull();
    expect(targetProximity(3.5, 4.5, -1)).toBeNull();
    expect(targetProximity(3.5, 4.5, Number.NaN)).toBeNull();
    expect(targetProximity(3.5, 3.8, 0)).toEqual({ gap: 0.3, achieved: false });
  });
});
