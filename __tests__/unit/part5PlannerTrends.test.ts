import {
  buildTrendInsights,
  formatScaleMax,
  plannerProjectionSummary,
  resolvePlannerRows,
  targetInputHint,
  targetInputsValid,
} from '../../src/lib/part5PlannerTrends';
import type { GradeEntry, GradingScale, Semester, SemesterSummary } from '../../src/types';

const grade = (id: string, letter: string, points: number): GradeEntry => ({
  id,
  letter,
  points,
  minPct: null,
  maxPct: null,
});

const plannerScale: GradingScale = {
  id: 'scale-test',
  name: 'Test Scale',
  university: null,
  kind: 'absolute',
  isBuiltin: false,
  grades: [grade('g-a', 'A', 4), grade('g-b', 'B', 3), grade('g-f', 'F', 0)],
  note: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const semester = (id: string, name: string, sortOrder: number): Semester => ({
  id,
  degreeId: 'deg-1',
  name,
  term: null,
  sortOrder,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const summary = (
  id: string,
  name: string,
  sortOrder: number,
  gpa: number | null,
  credits: number,
  unresolvedCount = 0,
): SemesterSummary => ({
  semester: semester(id, name, sortOrder),
  courses: [],
  credits,
  gpa,
  unresolvedCount,
});

describe('formatScaleMax', () => {
  it('keeps integer maxima readable and preserves decimals', () => {
    expect(formatScaleMax(4)).toBe('4.0');
    expect(formatScaleMax(5)).toBe('5.0');
    expect(formatScaleMax(4.25)).toBe('4.25');
  });

  it('falls back to 4.0 for invalid maxima', () => {
    expect(formatScaleMax(0)).toBe('4.0');
    expect(formatScaleMax(Number.NaN)).toBe('4.0');
    expect(formatScaleMax(-1)).toBe('4.0');
  });
});

describe('buildTrendInsights', () => {
  it('returns empty, honest insights when there are no graded semesters', () => {
    const insights = buildTrendInsights(
      [summary('s1', 'Fall 2025', 1, null, 0, 2)],
      4,
      120,
    );
    expect(insights.chartPoints).toEqual([]);
    expect(insights.gradedSemesters).toBe(0);
    expect(insights.totalSemesters).toBe(1);
    expect(insights.best).toBeNull();
    expect(insights.latest).toBeNull();
    expect(insights.lowest).toBeNull();
    expect(insights.trendDelta).toBeNull();
    expect(insights.unresolvedCount).toBe(2);
    expect(insights.gradedCredits).toBe(0);
    expect(insights.creditProgress).toBe(0);
    expect(insights.creditsRemaining).toBe(120);
    expect(insights.summary).toContain('No graded semesters yet');
    expect(insights.summary).toContain('0 to 4.0');
  });

  it('computes best, latest, deltas and progress from real data only', () => {
    const summaries = [
      summary('s1', 'Fall 2024', 1, 3.0, 15),
      summary('s2', 'Spring 2025', 2, null, 0, 1),
      summary('s3', 'Fall 2025', 3, 3.5, 18),
      summary('s4', 'Spring 2026', 4, 3.25, 12),
    ];
    const insights = buildTrendInsights(summaries, 5, 120);
    expect(insights.chartPoints).toEqual([
      ['Fall 2024', 3.0],
      ['Fall 2025', 3.5],
      ['Spring 2026', 3.25],
    ]);
    expect(insights.gradedSemesters).toBe(3);
    expect(insights.totalSemesters).toBe(4);
    expect(insights.best).toEqual({ id: 's3', name: 'Fall 2025', gpa: 3.5, credits: 18 });
    expect(insights.lowest).toEqual({ id: 's1', name: 'Fall 2024', gpa: 3.0, credits: 15 });
    expect(insights.latest).toEqual({ id: 's4', name: 'Spring 2026', gpa: 3.25, credits: 12 });
    expect(insights.trendDelta).toBe(0.25);
    expect(insights.gradedCredits).toBe(45);
    expect(insights.unresolvedCount).toBe(1);
    expect(insights.deltasBySemesterId).toEqual({ s1: null, s3: 0.5, s4: -0.25 });
    expect(insights.creditProgress).toBeCloseTo(45 / 120, 6);
    expect(insights.creditsRemaining).toBe(75);
    expect(insights.summary).toContain('0 to 5.0');
    expect(insights.summary).toContain('Fall 2025 3.50');
  });

  it('handles a single graded semester without inventing a trend', () => {
    const insights = buildTrendInsights(
      [summary('s1', 'Fall 2025', 1, 3.42, 16)],
      4,
      null,
    );
    expect(insights.chartPoints).toHaveLength(1);
    expect(insights.best?.id).toBe('s1');
    expect(insights.latest?.id).toBe('s1');
    expect(insights.trendDelta).toBeNull();
    expect(insights.deltasBySemesterId).toEqual({ s1: null });
    expect(insights.creditProgress).toBeNull();
    expect(insights.creditsRemaining).toBeNull();
  });

  it('clamps progress and keeps earliest semester on ties', () => {
    const insights = buildTrendInsights(
      [
        summary('s1', 'S1', 1, 4.0, 70),
        summary('s2', 'S2', 2, 4.0, 70),
      ],
      4,
      100,
    );
    expect(insights.best?.id).toBe('s1');
    expect(insights.lowest?.id).toBe('s1');
    expect(insights.trendDelta).toBe(0);
    expect(insights.creditProgress).toBe(1);
    expect(insights.creditsRemaining).toBe(0);
  });
});

describe('resolvePlannerRows', () => {
  it('ignores fully empty rows without errors or planned entries', () => {
    const result = resolvePlannerRows(
      [{ id: 'r1', creditHoursText: '   ', letter: null }],
      plannerScale,
    );
    expect(result.planned).toEqual([]);
    expect(result.validCount).toBe(0);
    expect(result.errors.r1).toEqual({ credit: null, grade: null });
  });

  it('accepts a valid row and maps the grade to scale points', () => {
    const result = resolvePlannerRows(
      [{ id: 'r1', creditHoursText: '3', letter: 'A' }],
      plannerScale,
    );
    expect(result.planned).toEqual([{ creditHours: 3, points: 4 }]);
    expect(result.errors.r1).toEqual({ credit: null, grade: null });
  });

  it('flags bad credits and missing grade independently and excludes the row', () => {
    const result = resolvePlannerRows(
      [
        { id: 'bad-credit', creditHoursText: '0', letter: 'A' },
        { id: 'no-grade', creditHoursText: '3', letter: null },
        { id: 'unknown-grade', creditHoursText: '3', letter: 'Z' },
      ],
      plannerScale,
    );
    expect(result.planned).toEqual([]);
    expect(result.errors['bad-credit']?.credit).toBeTruthy();
    expect(result.errors['bad-credit']?.grade).toBeNull();
    expect(result.errors['no-grade']?.grade).toBe('Pick an expected grade');
    expect(result.errors['unknown-grade']?.grade).toBe('Pick an expected grade');
  });

  it('keeps valid rows alongside invalid ones', () => {
    const result = resolvePlannerRows(
      [
        { id: 'ok', creditHoursText: '4', letter: 'B' },
        { id: 'bad', creditHoursText: 'nope', letter: 'A' },
      ],
      plannerScale,
    );
    expect(result.planned).toEqual([{ creditHours: 4, points: 3 }]);
    expect(result.validCount).toBe(1);
    expect(result.errors.bad?.credit).toBeTruthy();
  });
});

describe('targetInputHint', () => {
  it('returns null for empty or valid input', () => {
    expect(targetInputHint('', '', 4)).toBeNull();
    expect(targetInputHint('3.5', '30', 4)).toBeNull();
  });

  it('explains non-numeric and out-of-range targets with the scale maximum', () => {
    expect(targetInputHint('abc', '30', 4)).toMatch(/number/);
    expect(targetInputHint('5', '30', 4)).toContain('0.00 and 4.0');
    expect(targetInputHint('3.5', '0', 4)).toMatch(/greater than zero/);
    expect(targetInputHint('3.5', 'abc', 5)).toMatch(/number/);
  });

  it('uses decimal maxima verbatim', () => {
    expect(targetInputHint('6', '10', 4.25)).toContain('4.25');
  });
});

describe('targetInputsValid', () => {
  it('validates range and positivity against the active scale', () => {
    expect(targetInputsValid('3.5', '36', 4)).toBe(true);
    expect(targetInputsValid('4.5', '36', 4)).toBe(false);
    expect(targetInputsValid('3.5', '0', 4)).toBe(false);
    expect(targetInputsValid('', '36', 4)).toBe(false);
  });
});

describe('plannerProjectionSummary', () => {
  it('describes a projection with delta and credits', () => {
    const text = plannerProjectionSummary({
      projected: 3.42,
      currentCgpa: 3.2,
      delta: 0.22,
      plannedCount: 2,
      plannedCredits: 6,
      completedCredits: 48,
      maxPoints: 4,
    });
    expect(text).toContain('3.42');
    expect(text).toContain('0 to 4.0');
    expect(text).toContain('increase of 0.22');
    expect(text).toContain('2 planned courses');
  });

  it('handles null projection without a delta sentence', () => {
    const text = plannerProjectionSummary({
      projected: null,
      currentCgpa: null,
      delta: null,
      plannedCount: 0,
      plannedCredits: 0,
      completedCredits: 0,
      maxPoints: 5,
    });
    expect(text).toContain('not enough data');
    expect(text).toContain('0 to 5.0');
    expect(text).not.toContain('increase');
  });
});
