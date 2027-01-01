import {
  activityAccessibilityLabel,
  courseGradeText,
  coursePointsText,
  courseRowAccessibilityLabel,
  courseStatus,
  deltaDirection,
  deriveCreditProgress,
  deriveHomeStats,
  deriveLatestPerformance,
  deriveRecentActivity,
  describeGpaDelta,
  formatActivityDate,
  formatCreditLabel,
  formatCreditValue,
  formatMarksPct,
  formatScaleMax,
  formatSemesterLabel,
  formatCourseLabel,
  part5Colors,
  semesterCardAccessibilityLabel,
  semesterCompletion,
  semesterMetaLine,
  semesterPosition,
  semesterStatus,
  semesterStatusLabel,
} from '../../src/lib/part5HomeSemesters';
import type { Course, CourseResolution, SemesterSummary } from '../../src/types';
import { colorSchemes, type ThemeColors } from '../../src/lib/theme';

const makeCourse = (overrides: Partial<Course> = {}): Course => ({
  id: overrides.id ?? 'course-1',
  semesterId: overrides.semesterId ?? 'sem-1',
  name: overrides.name ?? 'Course',
  creditHours: overrides.creditHours ?? 3,
  gradeLetter: 'gradeLetter' in overrides ? (overrides.gradeLetter ?? null) : 'A',
  marksPct: overrides.marksPct ?? null,
  sortOrder: overrides.sortOrder ?? 1,
  createdAt: overrides.createdAt ?? '2026-01-01T10:00:00.000Z',
});

const makeResolution = (
  course: Course,
  options: { points?: number | null; unresolved?: boolean } = {},
): CourseResolution => {
  const points = 'points' in options ? (options.points ?? null) : 4;
  return {
    course,
    points,
    matchedLetter: points === null ? null : 'A',
    unresolved: options.unresolved ?? false,
  };
};

const makeSummary = (args: {
  id: string;
  name?: string;
  term?: string | null;
  courses?: readonly CourseResolution[];
  credits?: number;
  gpa?: number | null;
  createdAt?: string;
  sortOrder?: number;
}): SemesterSummary => ({
  semester: {
    id: args.id,
    degreeId: 'deg-1',
    name: args.name ?? `Semester ${args.id}`,
    term: args.term ?? null,
    sortOrder: args.sortOrder ?? 1,
    createdAt: args.createdAt ?? '2026-01-01T00:00:00.000Z',
  },
  courses: args.courses ?? [],
  credits: args.credits ?? 0,
  gpa: args.gpa === undefined ? null : args.gpa,
  unresolvedCount: 0,
});

const localIso = (y: number, m: number, d: number): string => new Date(y, m, d, 12, 0, 0).toISOString();

describe('semesterStatus', () => {
  it('marks a semester with no courses as empty', () => {
    expect(semesterStatus(makeSummary({ id: 's1' }))).toBe('empty');
    expect(semesterStatusLabel('empty')).toBe('Empty');
  });

  it('marks a semester with only graded courses as completed', () => {
    const s = makeSummary({
      id: 's1',
      gpa: 3.5,
      credits: 3,
      courses: [makeResolution(makeCourse({ gradeLetter: 'B+' }), { points: 3.5 })],
    });
    expect(semesterStatus(s)).toBe('completed');
    expect(semesterStatusLabel('completed')).toBe('Completed');
  });

  it('marks a semester with any ungraded course as in progress', () => {
    const inProgress = makeResolution(
      makeCourse({ id: 'c2', gradeLetter: null, marksPct: null }),
      { points: null },
    );
    const graded = makeResolution(makeCourse({ id: 'c1', gradeLetter: 'A' }), { points: 4 });
    const onlyInProgress = makeSummary({ id: 's1', courses: [inProgress] });
    const mixed = makeSummary({ id: 's2', courses: [graded, inProgress], gpa: 3.8 });
    expect(semesterStatus(onlyInProgress)).toBe('in-progress');
    expect(semesterStatus(mixed)).toBe('in-progress');
    expect(semesterStatusLabel('in-progress')).toBe('In progress');
  });
});

describe('deriveHomeStats', () => {
  it('counts semesters, courses, graded and in-progress courses from real data', () => {
    const graded = makeResolution(makeCourse({ id: 'c1', gradeLetter: 'A' }), { points: 4 });
    const inProgress = makeResolution(
      makeCourse({ id: 'c2', gradeLetter: null, marksPct: null }),
      { points: null },
    );
    const stats = deriveHomeStats([
      makeSummary({ id: 's1', courses: [graded, inProgress] }),
      makeSummary({ id: 's2', courses: [graded] }),
      makeSummary({ id: 's3' }),
    ]);
    expect(stats).toEqual({
      semesterCount: 3,
      courseCount: 3,
      gradedCourseCount: 2,
      inProgressCourseCount: 1,
    });
  });

  it('returns zeros when there are no semesters', () => {
    expect(deriveHomeStats([])).toEqual({
      semesterCount: 0,
      courseCount: 0,
      gradedCourseCount: 0,
      inProgressCourseCount: 0,
    });
  });
});

describe('deriveLatestPerformance', () => {
  it('returns null when no semester has a GPA', () => {
    expect(deriveLatestPerformance([])).toBeNull();
    expect(
      deriveLatestPerformance([
        makeSummary({ id: 's1', gpa: null }),
        makeSummary({ id: 's2', gpa: null }),
      ]),
    ).toBeNull();
  });

  it('returns the latest graded semester with no comparison when it is the only one', () => {
    const result = deriveLatestPerformance([
      makeSummary({ id: 's1', name: 'First', gpa: null }),
      makeSummary({
        id: 's2',
        name: 'Second',
        term: 'Fall 2025',
        gpa: 3.5,
        credits: 15,
        courses: [makeResolution(makeCourse({ id: 'c1' }), { points: 3.5 })],
      }),
    ]);
    expect(result).not.toBeNull();
    expect(result?.latest.id).toBe('s2');
    expect(result?.latest.gpa).toBe(3.5);
    expect(result?.latest.courseCount).toBe(1);
    expect(result?.latest.status).toBe('completed');
    expect(result?.latest.term).toBe('Fall 2025');
    expect(result?.previous).toBeNull();
    expect(result?.delta).toBeNull();
  });

  it('compares the latest graded semester with the prior graded one, skipping nulls', () => {
    const result = deriveLatestPerformance([
      makeSummary({ id: 's1', name: 'Year 1', gpa: 3.0, credits: 12 }),
      makeSummary({ id: 's2', name: 'Year 2', gpa: null }),
      makeSummary({ id: 's3', name: 'Year 3', gpa: 3.25, credits: 15 }),
      makeSummary({ id: 's4', name: 'Year 4', gpa: null }),
    ]);
    expect(result?.latest.id).toBe('s3');
    expect(result?.previous?.id).toBe('s1');
    expect(result?.delta).toBe(0.25);
  });

  it('rounds deltas to two decimal places', () => {
    const result = deriveLatestPerformance([
      makeSummary({ id: 's1', gpa: 3.1 }),
      makeSummary({ id: 's2', gpa: 3.35 }),
    ]);
    expect(result?.delta).toBe(0.25);
    const lowered = deriveLatestPerformance([
      makeSummary({ id: 's1', gpa: 3.6 }),
      makeSummary({ id: 's2', gpa: 3.33 }),
    ]);
    expect(lowered?.delta).toBe(-0.27);
  });

  it('keeps the in-progress status of the latest graded semester', () => {
    const graded = makeResolution(makeCourse({ id: 'c1', gradeLetter: 'A' }), { points: 4 });
    const inProgress = makeResolution(
      makeCourse({ id: 'c2', gradeLetter: null, marksPct: null }),
      { points: null },
    );
    const result = deriveLatestPerformance([
      makeSummary({ id: 's1', gpa: 3.4, courses: [graded] }),
      makeSummary({ id: 's2', gpa: 3.7, courses: [graded, inProgress] }),
    ]);
    expect(result?.latest.id).toBe('s2');
    expect(result?.latest.status).toBe('in-progress');
    expect(result?.delta).toBe(0.3);
  });
});

describe('describeGpaDelta', () => {
  it('formats positive, negative, zero and invalid deltas', () => {
    expect(describeGpaDelta(0.25)).toBe('+0.25 from previous semester');
    expect(describeGpaDelta(-0.1)).toBe('−0.10 from previous semester');
    expect(describeGpaDelta(0)).toBe('No change from previous semester');
    expect(describeGpaDelta(Number.NaN)).toBe('No change from previous semester');
  });
});

describe('deriveCreditProgress', () => {
  it('returns null when the program has no positive credit target', () => {
    expect(deriveCreditProgress(null, 30)).toBeNull();
    expect(deriveCreditProgress(undefined, 30)).toBeNull();
    expect(deriveCreditProgress(0, 30)).toBeNull();
    expect(deriveCreditProgress(-10, 30)).toBeNull();
    expect(deriveCreditProgress(Number.NaN, 30)).toBeNull();
  });

  it('computes earned, remaining and ratio from real credits', () => {
    expect(deriveCreditProgress(130, 45.5)).toEqual({
      earned: 45.5,
      target: 130,
      remaining: 84.5,
      ratio: 45.5 / 130,
    });
  });

  it('clamps when earned exceeds the target and treats invalid earned as zero', () => {
    expect(deriveCreditProgress(120, 150)).toEqual({
      earned: 150,
      target: 120,
      remaining: 0,
      ratio: 1,
    });
    expect(deriveCreditProgress(120, Number.NaN)).toEqual({
      earned: 0,
      target: 120,
      remaining: 120,
      ratio: 0,
    });
  });
});

describe('deriveRecentActivity', () => {
  it('returns only real semester and course additions sorted newest first', () => {
    const later = localIso(2026, 2, 10);
    const earlier = localIso(2026, 1, 5);
    const newest = localIso(2026, 2, 20);
    const summaries = [
      makeSummary({
        id: 's1',
        name: 'Fall 2025',
        createdAt: earlier,
        courses: [
          makeResolution(
            makeCourse({ id: 'c1', name: 'Calculus', createdAt: later }),
            { points: 4 },
          ),
        ],
      }),
      makeSummary({
        id: 's2',
        name: 'Spring 2026',
        createdAt: newest,
        courses: [],
      }),
    ];
    const items = deriveRecentActivity(summaries);
    expect(items.map((i) => i.key)).toEqual(['semester:s2', 'course:c1', 'semester:s1']);
    expect(items[0]).toMatchObject({
      kind: 'semester',
      title: 'Spring 2026',
      subtitle: 'Semester added',
    });
    expect(items[1]).toMatchObject({
      kind: 'course',
      title: 'Calculus',
      subtitle: 'Fall 2025 · Course added',
    });
  });

  it('respects the limit and handles empty input', () => {
    const summaries = [
      makeSummary({
        id: 's1',
        createdAt: localIso(2026, 0, 1),
        courses: [
          makeResolution(makeCourse({ id: 'c1', createdAt: localIso(2026, 0, 2) }), { points: 4 }),
          makeResolution(makeCourse({ id: 'c2', createdAt: localIso(2026, 0, 3) }), { points: 4 }),
        ],
      }),
    ];
    expect(deriveRecentActivity(summaries, 2).map((i) => i.key)).toEqual(['course:c2', 'course:c1']);
    expect(deriveRecentActivity(summaries, 0)).toEqual([]);
    expect(deriveRecentActivity([], 3)).toEqual([]);
  });

  it('includes the term in the semester subtitle when present', () => {
    const items = deriveRecentActivity([
      makeSummary({ id: 's1', name: 'Semester 1', term: 'Spring 2026', createdAt: localIso(2026, 0, 1) }),
    ]);
    expect(items[0]?.subtitle).toBe('Spring 2026 · Semester added');
  });

  it('sorts records with invalid created dates last without dropping them', () => {
    const items = deriveRecentActivity([
      makeSummary({ id: 'bad', createdAt: 'not-a-date' }),
      makeSummary({ id: 'good', createdAt: localIso(2026, 0, 1) }),
    ]);
    expect(items.map((i) => i.semesterId)).toEqual(['good', 'bad']);
  });
});

describe('formatActivityDate', () => {
  it('formats valid ISO dates and returns empty for invalid input', () => {
    expect(formatActivityDate(localIso(2026, 0, 5))).toBe('Jan 5, 2026');
    expect(formatActivityDate(localIso(2025, 11, 31))).toBe('Dec 31, 2025');
    expect(formatActivityDate('not-a-date')).toBe('');
  });
});

describe('semesterPosition', () => {
  const summaries = [
    makeSummary({ id: 's1' }),
    makeSummary({ id: 's2' }),
    makeSummary({ id: 's3' }),
  ];

  it('reports earlier/later availability at boundaries', () => {
    expect(semesterPosition(summaries, 's1')).toEqual({
      index: 0,
      total: 3,
      canMoveEarlier: false,
      canMoveLater: true,
    });
    expect(semesterPosition(summaries, 's2')).toEqual({
      index: 1,
      total: 3,
      canMoveEarlier: true,
      canMoveLater: true,
    });
    expect(semesterPosition(summaries, 's3')).toEqual({
      index: 2,
      total: 3,
      canMoveEarlier: true,
      canMoveLater: false,
    });
  });

  it('returns null for unknown ids and single-semester lists cannot move', () => {
    expect(semesterPosition(summaries, 'missing')).toBeNull();
    expect(semesterPosition([makeSummary({ id: 'only' })], 'only')).toEqual({
      index: 0,
      total: 1,
      canMoveEarlier: false,
      canMoveLater: false,
    });
  });
});

describe('formatCreditValue', () => {
  it('formats credits compactly without floating point dust', () => {
    expect(formatCreditValue(12)).toBe('12');
    expect(formatCreditValue(12.5)).toBe('12.5');
    expect(formatCreditValue(0.75)).toBe('0.75');
    expect(formatCreditValue(3.0000000004)).toBe('3');
    expect(formatCreditValue(Number.NaN)).toBe('0');
  });
});

describe('Part 5 label formatters', () => {
  it('formats scale maxima to two decimals with a safe fallback', () => {
    expect(formatScaleMax(4)).toBe('4.00');
    expect(formatScaleMax(5)).toBe('5.00');
    expect(formatScaleMax(4.33)).toBe('4.33');
    expect(formatScaleMax(0)).toBe('4.00');
    expect(formatScaleMax(Number.NaN)).toBe('4.00');
  });

  it('pluralizes credit, course and semester labels', () => {
    expect(formatCreditLabel(3)).toBe('3 credits');
    expect(formatCreditLabel(1)).toBe('1 credit');
    expect(formatCreditLabel(0.75)).toBe('0.75 credits');
    expect(formatCourseLabel(0)).toBe('0 courses');
    expect(formatCourseLabel(1)).toBe('1 course');
    expect(formatSemesterLabel(2)).toBe('2 semesters');
    expect(formatSemesterLabel(1)).toBe('1 semester');
  });

  it('formats marks percentages without float dust', () => {
    expect(formatMarksPct(87)).toBe('87%');
    expect(formatMarksPct(87.5)).toBe('87.5%');
    expect(formatMarksPct(87.126)).toBe('87.1%');
    expect(formatMarksPct(Number.NaN)).toBe('');
  });
});

describe('course display helpers', () => {
  it('classifies in-progress, unresolved and graded courses', () => {
    const inProgress = makeResolution(
      makeCourse({ id: 'ip', gradeLetter: null, marksPct: null }),
      { points: null },
    );
    const unresolved = makeResolution(makeCourse({ id: 'u', gradeLetter: 'Z' }), {
      points: null,
      unresolved: true,
    });
    const graded = makeResolution(makeCourse({ id: 'g', gradeLetter: 'A' }), { points: 4 });
    expect(courseStatus(inProgress)).toBe('in-progress');
    expect(courseStatus(unresolved)).toBe('unresolved');
    expect(courseStatus(graded)).toBe('graded');
  });

  it('prefers the matched letter, then stored letter, then marks', () => {
    const matched = makeResolution(makeCourse({ gradeLetter: 'A-' }), { points: 3.7 });
    expect(courseGradeText(matched)).toBe('A');
    const unmatched = makeResolution(makeCourse({ gradeLetter: 'Z' }), {
      points: null,
      unresolved: true,
    });
    expect(courseGradeText(unmatched)).toBe('Z');
    const marksOnly = makeResolution(
      makeCourse({ gradeLetter: null, marksPct: 88 }),
      { points: 3.7 },
    );
    expect(courseGradeText(marksOnly)).toBe('A');
    const rawMarksUnmatched = makeResolution(
      makeCourse({ gradeLetter: null, marksPct: 42 }),
      { points: null, unresolved: true },
    );
    // Resolution says unresolved, but the raw marks are still shown honestly.
    expect(courseGradeText(rawMarksUnmatched)).toBe('42%');
    const noResult = makeResolution(
      makeCourse({ gradeLetter: null, marksPct: null }),
      { points: null },
    );
    expect(courseGradeText(noResult)).toBe('In progress');
  });

  it('describes points treatment per state', () => {
    const inProgress = makeResolution(
      makeCourse({ gradeLetter: null, marksPct: null }),
      { points: null },
    );
    expect(coursePointsText(inProgress)).toBe('No grade yet');
    const unresolved = makeResolution(makeCourse({ gradeLetter: 'Z' }), {
      points: null,
      unresolved: true,
    });
    expect(coursePointsText(unresolved)).toBe('Not counted in GPA');
    const graded = makeResolution(makeCourse({ gradeLetter: 'B+' }), { points: 3.33 });
    expect(coursePointsText(graded)).toBe('3.33 grade points');
  });

  it('builds a factual course accessibility label', () => {
    const r = makeResolution(
      makeCourse({ id: 'c1', name: 'Calculus', creditHours: 3, gradeLetter: 'A' }),
      { points: 4 },
    );
    const label = courseRowAccessibilityLabel(r);
    expect(label).toContain('Calculus');
    expect(label).toContain('3 credits');
    expect(label).toContain('Grade A');
    expect(label).toContain('4.00 grade points');
  });
});

describe('semester card presentation helpers', () => {
  it('builds the metadata line for each status', () => {
    const empty = makeSummary({ id: 's1' });
    expect(semesterMetaLine(empty)).toContain('0 credits');
    expect(semesterMetaLine(empty)).toContain('0 courses');
    expect(semesterMetaLine(empty)).toContain('No courses yet');

    const inProgressCourse = makeResolution(
      makeCourse({ id: 'c2', gradeLetter: null, marksPct: null }),
      { points: null },
    );
    const active = makeSummary({ id: 's2', credits: 3, courses: [inProgressCourse] });
    expect(semesterMetaLine(active)).toContain('1 course');
    expect(semesterMetaLine(active)).toContain('In progress');

    const graded = makeResolution(makeCourse({ id: 'c1', gradeLetter: 'A' }), { points: 4 });
    const done = makeSummary({ id: 's3', credits: 6, courses: [graded, graded] });
    expect(semesterMetaLine(done)).toBe('6 credits  ·  2 courses');
  });

  it('builds a rich semester accessibility label', () => {
    const s = makeSummary({
      id: 's1',
      name: 'Fall 2025',
      term: 'Fall 2025',
      gpa: 3.5,
      credits: 12,
      courses: [makeResolution(makeCourse({ id: 'c1' }), { points: 3.5 })],
    });
    const label = semesterCardAccessibilityLabel(s);
    expect(label).toContain('Fall 2025');
    expect(label).toContain('Term Fall 2025');
    expect(label).toContain('Completed');
    expect(label).toContain('GPA 3.50');
    expect(label).toContain('12 credits');
    expect(label).toContain('1 course');
  });

  it('computes graded-course completion ratio', () => {
    const graded = makeResolution(makeCourse({ id: 'c1' }), { points: 4 });
    const inProgress = makeResolution(
      makeCourse({ id: 'c2', gradeLetter: null, marksPct: null }),
      { points: null },
    );
    expect(semesterCompletion(makeSummary({ id: 'e' }))).toEqual({
      graded: 0,
      total: 0,
      ratio: 0,
    });
    const result = semesterCompletion(
      makeSummary({ id: 's', courses: [graded, inProgress, graded] }),
    );
    expect(result.total).toBe(3);
    expect(result.graded).toBe(2);
    expect(result.ratio).toBeCloseTo(2 / 3, 5);
  });
});

describe('deltaDirection', () => {
  it('maps signed deltas to up/down/flat', () => {
    expect(deltaDirection(0.3)).toBe('up');
    expect(deltaDirection(-0.2)).toBe('down');
    expect(deltaDirection(0)).toBe('flat');
    expect(deltaDirection(null)).toBe('flat');
    expect(deltaDirection(undefined)).toBe('flat');
    expect(deltaDirection(Number.NaN)).toBe('flat');
  });
});

describe('activityAccessibilityLabel', () => {
  it('joins title, subtitle and date', () => {
    const items = deriveRecentActivity([
      makeSummary({
        id: 's1',
        name: 'Fall 2025',
        createdAt: localIso(2026, 0, 5),
        courses: [
          makeResolution(
            makeCourse({ id: 'c1', name: 'Calculus', createdAt: localIso(2026, 0, 6) }),
            { points: 4 },
          ),
        ],
      }),
    ]);
    const courseItem = items.find((i) => i.kind === 'course');
    expect(courseItem).toBeDefined();
    if (courseItem) {
      const label = activityAccessibilityLabel(courseItem);
      expect(label).toContain('Calculus');
      expect(label).toContain('Course added');
      expect(label).toContain('Jan 6, 2026');
    }
  });
});

describe('part5Colors', () => {
  it('maps the real light palette additive tokens', () => {
    const colors = part5Colors(colorSchemes.light);
    expect(colors.gradientStart).toBe('#4338CA');
    expect(colors.gradientEnd).toBe('#6D28D9');
    expect(colors.onGradient).toBe('#FFFFFF');
    expect(colors.onGradientMuted).toBe('rgba(255, 255, 255, 0.78)');
    expect(colors.surfaceMuted).toBe('#F0EFF8');
    expect(colors.borderStrong).toBe('#D8D6E8');
    expect(colors.track).toBe('#E7E5F4');
  });

  it('maps the real dark palette additive tokens', () => {
    const colors = part5Colors(colorSchemes.dark);
    expect(colors.gradientStart).toBe('#34306E');
    expect(colors.gradientEnd).toBe('#2A2758');
    expect(colors.onGradient).toBe('#F4F3FA');
    expect(colors.surfaceMuted).toBe('#242639');
    expect(colors.borderStrong).toBe('#454861');
  });

  it('falls back to existing tokens for a legacy palette missing additive fields', () => {
    // Simulates the pre-Part-5 ThemeColors shape at runtime.
    const legacy = {
      ...colorSchemes.light,
      gradientStart: undefined,
      gradientEnd: undefined,
      onGradient: undefined,
      onGradientMuted: undefined,
      surfaceMuted: undefined,
      borderStrong: undefined,
      track: undefined,
    } as unknown as ThemeColors;
    const colors = part5Colors(legacy);
    expect(colors.gradientStart).toBe(colorSchemes.light.accent);
    expect(colors.gradientEnd).toBe(colorSchemes.light.accent);
    expect(colors.onGradient).toBe(colorSchemes.light.accentOn);
    expect(colors.surfaceMuted).toBe(colorSchemes.light.inputBg);
    expect(colors.borderStrong).toBe(colorSchemes.light.cardBorder);
    expect(colors.track).toBe(colorSchemes.light.skeleton);
  });
});
