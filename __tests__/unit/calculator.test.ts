import { computeCumulative, computeSemesterSummary, completedTotals, findGradeByLetter, findGradeByPct, formatGpa, projectCgpa, requiredAverage, resolveCourse, roundTo } from '../../src/lib/calculator';
import { getBuiltinScale } from '../../src/lib/builtinScales';
import type { Course, Semester } from '../../src/types';

const hec = getBuiltinScale('builtin-hec');
if (!hec) throw new Error('HEC scale missing');

const semester = (id: string, sortOrder = 1): Semester => ({
  id,
  degreeId: 'deg-1',
  name: `Semester ${sortOrder}`,
  term: null,
  sortOrder,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const course = (id: string, semesterId: string, creditHours: number, gradeLetter: string | null, marksPct: number | null = null, sortOrder = 1): Course => ({
  id,
  semesterId,
  name: `Course ${id}`,
  creditHours,
  gradeLetter,
  marksPct,
  sortOrder,
  createdAt: '2026-01-01T00:00:00.000Z',
});

describe('roundTo', () => {
  it('rounds half up and guards non-finite input', () => {
    expect(roundTo(3.14159, 2)).toBe(3.14);
    expect(roundTo(2.675, 2)).toBe(2.68);
    expect(roundTo(NaN, 2)).toBe(0);
    expect(roundTo(Infinity, 2)).toBe(0);
  });
});

describe('grade lookup', () => {
  it('matches letters case-insensitively', () => {
    expect(findGradeByLetter(hec, 'a-')?.points).toBe(3.7);
    expect(findGradeByLetter(hec, ' b ')?.points).toBe(3);
    expect(findGradeByLetter(hec, 'ZZZ')).toBeNull();
    expect(findGradeByLetter(hec, '')).toBeNull();
  });

  it('maps percentage bands across boundaries', () => {
    expect(findGradeByPct(hec, 95)?.letter).toBe('A');
    expect(findGradeByPct(hec, 85)?.letter).toBe('A');
    expect(findGradeByPct(hec, 84.99)?.letter).toBe('A-');
    expect(findGradeByPct(hec, 0)?.letter).toBe('F');
    expect(findGradeByPct(hec, 100)?.letter).toBe('A');
    expect(findGradeByPct(hec, NaN)).toBeNull();
  });
});

describe('resolveCourse', () => {
  it('prefers marks entry when both are provided', () => {
    const r = resolveCourse(course('c1', 's1', 3, 'C', 92), hec);
    expect(r.matchedLetter).toBe('A');
    expect(r.points).toBe(4);
  });

  it('marks unresolvable grades instead of averaging zero', () => {
    const r = resolveCourse(course('c1', 's1', 3, 'Q', null), hec);
    expect(r.unresolved).toBe(true);
    expect(r.points).toBeNull();
  });

  it('treats gradeless courses as in-progress, not unresolved', () => {
    const r = resolveCourse(course('c1', 's1', 3, null, null), hec);
    expect(r.unresolved).toBe(false);
    expect(r.points).toBeNull();
    // in-progress courses never poison the GPA
    const summary = computeSemesterSummary(semester('s1'), [course('c1', 's1', 3, null, null)], hec);
    expect(summary.gpa).toBeNull();
  });
});

describe('semester GPA', () => {
  it('computes HEC worked example: (4×4 + 3×3 + 3×2) / 10 = 3.10', () => {
    const s = semester('s1');
    const courses = [
      course('c1', 's1', 4, 'A'),
      course('c2', 's1', 3, 'B'),
      course('c3', 's1', 3, 'C'),
    ];
    const summary = computeSemesterSummary(s, courses, hec);
    expect(summary.gpa).toBe(3.1);
    expect(summary.credits).toBe(10);
  });

  it('returns null GPA for zero credits — never NaN', () => {
    const s = semester('s1');
    const summary = computeSemesterSummary(s, [], hec);
    expect(summary.gpa).toBeNull();
    expect(summary.credits).toBe(0);
  });

  it('excludes zero-credit courses from the denominator', () => {
    const s = semester('s1');
    const courses = [
      course('c1', 's1', 3, 'A'),
      course('c2', 's1', 0, 'F'),
    ];
    const summary = computeSemesterSummary(s, courses, hec);
    expect(summary.gpa).toBe(4);
    expect(summary.credits).toBe(3);
  });

  it('handles fractional credit hours', () => {
    const s = semester('s1');
    const courses = [
      course('c1', 's1', 1.5, 'A'),
      course('c2', 's1', 0.5, 'B'),
    ];
    const summary = computeSemesterSummary(s, courses, hec);
    // (1.5*4 + 0.5*3) / 2 = 3.75
    expect(summary.gpa).toBe(3.75);
    expect(summary.credits).toBe(2);
  });
});

describe('cumulative CGPA', () => {
  it('weights by credit hours across semesters', () => {
    const s1 = semester('s1', 1);
    const s2 = semester('s2', 2);
    const sum1 = computeSemesterSummary(s1, [course('c1', 's1', 3, 'A')], hec); // 4.0, 3cr
    const sum2 = computeSemesterSummary(s2, [course('c2', 's2', 3, 'B')], hec); // 3.0, 3cr
    const cum = computeCumulative([sum1, sum2]);
    expect(cum.gpa).toBe(3.5);
    expect(cum.totalCredits).toBe(6);
  });

  it('is null when nothing is gradable', () => {
    const s1 = semester('s1', 1);
    const sum1 = computeSemesterSummary(s1, [], hec);
    const cum = computeCumulative([sum1]);
    expect(cum.gpa).toBeNull();
    expect(cum.totalCredits).toBe(0);
  });
});

describe('what-if projection', () => {
  it('blends completed and planned courses', () => {
    const completed = [
      resolveCourse(course('c1', 's1', 3, 'B', null), hec), // 3.0 × 3
    ];
    const planned = [
      { creditHours: 3, points: 4 },
      { creditHours: 3, points: 2 },
    ];
    // (9 + 12 + 6) / 9 = 3.0
    expect(projectCgpa({ completed, planned })).toBe(3);
  });

  it('ignores invalid planned inputs instead of poisoning the result', () => {
    const completed = [resolveCourse(course('c1', 's1', 3, 'A', null), hec)];
    const planned = [
      { creditHours: -5, points: 4 },
      { creditHours: 3, points: 9 },
      { creditHours: Number.NaN, points: 3 },
    ];
    expect(projectCgpa({ completed, planned })).toBe(4);
  });

  it('returns null with no data', () => {
    expect(projectCgpa({ completed: [], planned: [] })).toBeNull();
  });
});

describe('requiredAverage', () => {
  it('computes the needed average to hit a target', () => {
    // 10cr already at 3.0 (30 pts), 10 remaining, target 3.2:
    // needed = (3.2 * 20 - 30) / 10 = 3.4
    expect(requiredAverage(30, 10, 10, 3.2)).toBe(3.4);
  });

  it('clamps impossible targets to 4', () => {
    // 10cr at 1.0, 1 remaining, target 4.0 → needs 31 → clamp 4
    expect(requiredAverage(10, 10, 1, 4)).toBe(4);
  });

  it('rejects invalid inputs', () => {
    expect(requiredAverage(30, 0, 10, 3.5)).toBeNull();
    expect(requiredAverage(30, 10, 0, 3.5)).toBeNull();
    expect(requiredAverage(30, 10, 10, 5)).toBeNull();
  });
});

describe('completedTotals', () => {
  it('sums only gradable courses', () => {
    const resolutions = [
      resolveCourse(course('c1', 's1', 3, 'A', null), hec),
      resolveCourse(course('c2', 's1', 3, 'Q', null), hec), // unresolved
      resolveCourse(course('c3', 's1', 0, 'B', null), hec), // zero credits
    ];
    const totals = completedTotals(resolutions);
    expect(totals.credits).toBe(3);
    expect(totals.points).toBe(12);
  });
});

describe('formatGpa', () => {
  it('renders null as em dash, never NaN', () => {
    expect(formatGpa(null)).toBe('—');
    expect(formatGpa(3.456)).toBe('3.46');
  });
});
