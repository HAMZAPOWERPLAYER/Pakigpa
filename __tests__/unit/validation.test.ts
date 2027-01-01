import {
  courseInputSchema,
  creditHoursSchema,
  marksPctSchema,
  parseCreditHours,
  parseMarksPct,
  parseNumber,
  customScaleSchema,
  settingsSchema,
  backupPayloadSchema,
  semesterInputSchema,
  degreeInputSchema,
} from '../../src/lib/validation';
import { getBuiltinScale } from '../../src/lib/builtinScales';

describe('parseNumber', () => {
  it('accepts integers, decimals and comma decimals', () => {
    expect(parseNumber('3')).toBe(3);
    expect(parseNumber(' 3.5 ')).toBe(3.5);
    expect(parseNumber('3,5')).toBe(3.5);
    expect(parseNumber('0')).toBe(0);
  });

  it('rejects garbage and empty strings', () => {
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('1.2.3')).toBeNull();
    expect(parseNumber('--4')).toBeNull();
    expect(parseNumber('1e10')).toBeNull();
  });
});

describe('creditHoursSchema', () => {
  it('accepts realistic credit values', () => {
    expect(creditHoursSchema.safeParse(3).success).toBe(true);
    expect(creditHoursSchema.safeParse(0.75).success).toBe(true);
  });

  it('rejects zero, negatives, NaN and absurd values', () => {
    expect(creditHoursSchema.safeParse(0).success).toBe(false);
    expect(creditHoursSchema.safeParse(-1).success).toBe(false);
    expect(creditHoursSchema.safeParse(Number.NaN).success).toBe(false);
    expect(creditHoursSchema.safeParse(Number.POSITIVE_INFINITY).success).toBe(false);
    expect(creditHoursSchema.safeParse(25).success).toBe(false);
  });
});

describe('marksPctSchema', () => {
  it('bounds marks to 0-100', () => {
    expect(marksPctSchema.safeParse(0).success).toBe(true);
    expect(marksPctSchema.safeParse(100).success).toBe(true);
    expect(marksPctSchema.safeParse(-0.5).success).toBe(false);
    expect(marksPctSchema.safeParse(100.5).success).toBe(false);
  });
});

describe('parseCreditHours / parseMarksPct', () => {
  it('round-trips valid text into validated numbers', () => {
    expect(parseCreditHours('3.0')).toEqual({ success: true, data: 3 });
    expect(parseMarksPct('87.5')).toEqual({ success: true, data: 87.5 });
  });

  it('returns structured errors for invalid text', () => {
    const bad = parseCreditHours('xyz');
    expect(bad.success).toBe(false);
    if (!bad.success) {
      expect(bad.error.fieldErrors?.creditHours).toBeTruthy();
    }
    const big = parseMarksPct('140');
    expect(big.success).toBe(false);
  });
});

describe('courseInputSchema', () => {
  it('requires a name and valid numbers', () => {
    expect(
      courseInputSchema.safeParse({ name: 'PF', creditHours: 3, gradeLetter: 'A', marksPct: null }).success,
    ).toBe(true);
    expect(
      courseInputSchema.safeParse({ name: '   ', creditHours: 3, gradeLetter: 'A', marksPct: null }).success,
    ).toBe(false);
    expect(
      courseInputSchema.safeParse({ name: 'PF', creditHours: -2, gradeLetter: 'A', marksPct: null }).success,
    ).toBe(false);
  });
});

describe('semesterInputSchema / degreeInputSchema', () => {
  it('requires names, bounds lengths', () => {
    expect(semesterInputSchema.safeParse({ name: 'Fall 2025', term: null }).success).toBe(true);
    expect(semesterInputSchema.safeParse({ name: '', term: null }).success).toBe(false);
    expect(degreeInputSchema.safeParse({ name: 'BSCS' }).success).toBe(true);
    expect(degreeInputSchema.safeParse({ name: 'x'.repeat(90) }).success).toBe(false);
  });
});

describe('customScaleSchema', () => {
  it('accepts a well-formed scale', () => {
    const result = customScaleSchema.safeParse({
      name: 'My Uni',
      university: null,
      kind: 'absolute',
      grades: [
        { letter: 'A', points: 4, minPct: 85, maxPct: null },
        { letter: 'B', points: 3, minPct: 70, maxPct: 84.99 },
        { letter: 'F', points: 0, minPct: 0, maxPct: 69.99 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects duplicate letters, inverted bands and tiny tables', () => {
    expect(
      customScaleSchema.safeParse({
        name: 'X',
        university: null,
        kind: 'absolute',
        grades: [
          { letter: 'A', points: 4, minPct: 85, maxPct: null },
          { letter: 'a', points: 3, minPct: 70, maxPct: 84.99 },
        ],
      }).success,
    ).toBe(false);

    expect(
      customScaleSchema.safeParse({
        name: 'X',
        university: null,
        kind: 'absolute',
        grades: [
          { letter: 'A', points: 4, minPct: 90, maxPct: 80 },
          { letter: 'B', points: 3, minPct: 0, maxPct: 79.99 },
        ],
      }).success,
    ).toBe(false);

    expect(
      customScaleSchema.safeParse({
        name: 'X',
        university: null,
        kind: 'absolute',
        grades: [{ letter: 'A', points: 4, minPct: 85, maxPct: null }],
      }).success,
    ).toBe(false);
  });

  it('rejects out-of-range points', () => {
    expect(
      customScaleSchema.safeParse({
        name: 'X',
        university: null,
        kind: 'absolute',
        grades: [
          { letter: 'S', points: 5.5, minPct: 85, maxPct: null },
          { letter: 'B', points: 3, minPct: 0, maxPct: 84.99 },
        ],
      }).success,
    ).toBe(false);
  });
});

describe('settingsSchema', () => {
  it('accepts defaults and rejects unknown theme values', () => {
    expect(
      settingsSchema.safeParse({
        onboardingDone: false,
        themePreference: 'system',
        activeDegreeId: null,
        hapticsEnabled: true,
        legalAcknowledged: false,
      }).success,
    ).toBe(true);
    expect(
      settingsSchema.safeParse({
        onboardingDone: false,
        themePreference: 'purple',
        activeDegreeId: null,
        hapticsEnabled: true,
        legalAcknowledged: false,
      }).success,
    ).toBe(false);
  });
});

describe('backupPayloadSchema', () => {
  it('accepts a realistic full backup built from builtin data', () => {
    const hec = getBuiltinScale('builtin-hec');
    if (!hec) throw new Error('missing hec');
    const payload = {
      app: 'PakiGPA' as const,
      schemaVersion: 1 as const,
      exportedAt: '2026-08-28T10:00:00.000Z',
      degrees: [{ id: 'd1', name: 'BSCS', scaleId: 'builtin-hec', createdAt: '2026-08-28T10:00:00.000Z' }],
      semesters: [
        { id: 's1', degreeId: 'd1', name: 'Semester 1', term: null, sortOrder: 1, createdAt: '2026-08-28T10:00:00.000Z' },
      ],
      courses: [
        { id: 'c1', semesterId: 's1', name: 'PF', creditHours: 3, gradeLetter: 'A', marksPct: null, createdAt: '2026-08-28T10:00:00.000Z' },
      ],
      customScales: [],
      settings: {
        onboardingDone: true,
        themePreference: 'dark' as const,
        activeDegreeId: 'd1',
        hapticsEnabled: true,
        legalAcknowledged: true,
      },
    };
    expect(backupPayloadSchema.safeParse(payload).success).toBe(true);
  });

  it('rejects foreign apps and corrupt records', () => {
    const base = {
      app: 'OtherApp',
      schemaVersion: 1,
      exportedAt: '2026-08-28T10:00:00.000Z',
      degrees: [],
      semesters: [],
      courses: [],
      customScales: [],
      settings: {
        onboardingDone: true,
        themePreference: 'dark',
        activeDegreeId: null,
        hapticsEnabled: true,
        legalAcknowledged: true,
      },
    };
    expect(backupPayloadSchema.safeParse(base).success).toBe(false);
    expect(
      backupPayloadSchema.safeParse({
        ...base,
        app: 'PakiGPA',
        courses: [{ id: 'c1', semesterId: 's1', name: 'PF', creditHours: 999, gradeLetter: null, marksPct: null, createdAt: 'x' }],
      }).success,
    ).toBe(false);
  });
});
