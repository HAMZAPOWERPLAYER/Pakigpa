import {
  backupDumpSchema,
  backupPayloadSchema,
  normalizeBackupPayload,
  orderCourses,
} from '../../src/lib/validation';

type JsonRecord = Record<string, unknown>;

const ISO = '2026-08-28T10:00:00.000Z';

const customScale5 = (overrides: JsonRecord = {}): JsonRecord => ({
  id: 'custom-5',
  name: 'Custom 5.0',
  university: 'Test University',
  kind: 'absolute',
  isBuiltin: false,
  grades: [
    { id: 'g1', letter: 'A', points: 5, minPct: 90, maxPct: null },
    { id: 'g2', letter: 'B', points: 4, minPct: 75, maxPct: 89.99 },
    { id: 'g3', letter: 'F', points: 0, minPct: 0, maxPct: 74.99 },
  ],
  note: '5.0 scale',
  createdAt: ISO,
  ...overrides,
});

const baseSettings = (overrides: JsonRecord = {}): JsonRecord => ({
  onboardingDone: true,
  themePreference: 'dark',
  activeDegreeId: 'd1',
  hapticsEnabled: true,
  legalAcknowledged: true,
  lastBackupAt: ISO,
  ...overrides,
});

const basePayload = (): JsonRecord => ({
  app: 'PakiGPA',
  schemaVersion: 1,
  exportedAt: ISO,
  degrees: [
    {
      id: 'd1',
      name: 'BSCS',
      scaleId: 'builtin-hec',
      totalCredits: 130,
      targetCgpa: 3.5,
      createdAt: ISO,
    },
  ],
  semesters: [
    { id: 's1', degreeId: 'd1', name: 'Semester 1', term: 'Fall 2025', sortOrder: 1, createdAt: ISO },
    { id: 's2', degreeId: 'd1', name: 'Semester 2', term: null, sortOrder: 2, createdAt: ISO },
  ],
  courses: [
    { id: 'c1', semesterId: 's1', name: 'PF', creditHours: 3, gradeLetter: 'A', marksPct: null, sortOrder: 1, createdAt: ISO },
    { id: 'c2', semesterId: 's1', name: 'OOP', creditHours: 4, gradeLetter: 'B', marksPct: null, sortOrder: 2, createdAt: ISO },
    { id: 'c3', semesterId: 's2', name: 'Discrete', creditHours: 3, gradeLetter: 'B+', marksPct: null, sortOrder: 1, createdAt: ISO },
  ],
  customScales: [],
  settings: baseSettings(),
});

const minimalDegree = (overrides: JsonRecord = {}): JsonRecord => ({
  id: 'd1',
  name: 'BSCS',
  scaleId: 'builtin-hec',
  createdAt: ISO,
  ...overrides,
});

const minimalSemester = (overrides: JsonRecord = {}): JsonRecord => ({
  id: 's1',
  degreeId: 'd1',
  name: 'Semester 1',
  term: null,
  sortOrder: 1,
  createdAt: ISO,
  ...overrides,
});

const minimalCourse = (overrides: JsonRecord = {}): JsonRecord => ({
  id: 'c1',
  semesterId: 's1',
  name: 'PF',
  creditHours: 3,
  gradeLetter: 'A',
  marksPct: null,
  createdAt: ISO,
  ...overrides,
});

const minimalDump = (): JsonRecord => ({
  degrees: [minimalDegree()],
  semesters: [minimalSemester()],
  courses: [minimalCourse()],
  customScales: [],
});

const acceptsPayload = (payload: unknown): boolean => backupPayloadSchema.safeParse(payload).success;
const acceptsDump = (payload: unknown): boolean => backupDumpSchema.safeParse(payload).success;

const parsePayload = (input: unknown) => {
  const result = backupPayloadSchema.safeParse(input);
  if (!result.success) {
    throw new Error(`Expected a schema-valid backup payload: ${result.error.message}`);
  }
  return normalizeBackupPayload(result.data);
};

describe('legacy v1 backup normalization', () => {
  it('fills missing degree and settings fields with nulls while preserving ids and timestamps', () => {
    const legacy = {
      ...basePayload(),
      degrees: [
        { id: 'd1', name: 'BSCS', scaleId: 'builtin-hec', createdAt: '2026-02-01T08:00:00.000Z' },
      ],
      courses: [
        { id: 'c1', semesterId: 's1', name: 'PF', creditHours: 3, gradeLetter: 'A', marksPct: null, createdAt: '2026-02-01T09:00:00.000Z' },
        { id: 'c2', semesterId: 's1', name: 'OOP', creditHours: 4, gradeLetter: 'B', marksPct: null, createdAt: '2026-02-01T09:05:00.000Z' },
        { id: 'c3', semesterId: 's2', name: 'Discrete', creditHours: 3, gradeLetter: 'B+', marksPct: null, createdAt: '2026-02-01T09:10:00.000Z' },
      ],
      settings: {
        onboardingDone: true,
        themePreference: 'dark',
        activeDegreeId: 'd1',
        hapticsEnabled: true,
        legalAcknowledged: true,
      },
    };

    const parsed = backupPayloadSchema.safeParse(legacy);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const normalized = normalizeBackupPayload(parsed.data);

    expect(normalized.exportedAt).toBe(ISO);
    expect(normalized.degrees).toEqual([
      {
        id: 'd1',
        name: 'BSCS',
        scaleId: 'builtin-hec',
        totalCredits: null,
        targetCgpa: null,
        createdAt: '2026-02-01T08:00:00.000Z',
      },
    ]);
    expect(normalized.semesters.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(normalized.courses.map((c) => ({ id: c.id, sortOrder: c.sortOrder, createdAt: c.createdAt }))).toEqual([
      { id: 'c1', sortOrder: 1, createdAt: '2026-02-01T09:00:00.000Z' },
      { id: 'c2', sortOrder: 2, createdAt: '2026-02-01T09:05:00.000Z' },
      { id: 'c3', sortOrder: 1, createdAt: '2026-02-01T09:10:00.000Z' },
    ]);
    expect(normalized.settings.lastBackupAt).toBeNull();
    expect(normalized.settings.activeDegreeId).toBe('d1');
  });

  it('repairs a stale activeDegreeId to the first degree', () => {
    const payload = {
      ...basePayload(),
      degrees: [
        { id: 'd1', name: 'BSCS', scaleId: 'builtin-hec', createdAt: ISO },
        { id: 'd2', name: 'MSCS', scaleId: 'builtin-hec', createdAt: ISO },
      ],
      settings: baseSettings({ activeDegreeId: 'ghost' }),
    };
    expect(parsePayload(payload).settings.activeDegreeId).toBe('d1');
  });

  it('clears activeDegreeId when there are no degrees', () => {
    const payload = {
      ...basePayload(),
      degrees: [],
      semesters: [],
      courses: [],
      settings: baseSettings({ activeDegreeId: 'd1' }),
    };
    expect(parsePayload(payload).settings.activeDegreeId).toBeNull();
  });

  it('preserves a valid activeDegreeId', () => {
    const payload = {
      ...basePayload(),
      degrees: [
        { id: 'd1', name: 'BSCS', scaleId: 'builtin-hec', createdAt: ISO },
        { id: 'd2', name: 'MSCS', scaleId: 'builtin-hec', createdAt: ISO },
      ],
      settings: baseSettings({ activeDegreeId: 'd2' }),
    };
    expect(parsePayload(payload).settings.activeDegreeId).toBe('d2');
  });

  it('deep-normalizes a full valid backup with grades, custom scale and settings intact', () => {
    const payload = {
      app: 'PakiGPA',
      schemaVersion: 1,
      exportedAt: ISO,
      degrees: [
        {
          id: 'd1',
          name: 'BSCS',
          scaleId: 'custom-5',
          totalCredits: 136,
          targetCgpa: 4.5,
          createdAt: '2026-08-28T10:01:00.000Z',
        },
        {
          id: 'd2',
          name: 'MSCS',
          scaleId: 'builtin-hec',
          totalCredits: null,
          targetCgpa: null,
          createdAt: '2026-08-28T10:02:00.000Z',
        },
      ],
      semesters: [
        {
          id: 's1',
          degreeId: 'd1',
          name: 'Semester 1',
          term: 'Fall 2025',
          sortOrder: 1,
          createdAt: '2026-08-28T10:03:00.000Z',
        },
      ],
      courses: [
        {
          id: 'c1',
          semesterId: 's1',
          name: 'Programming',
          creditHours: 4,
          gradeLetter: 'A',
          marksPct: null,
          sortOrder: 10,
          createdAt: '2026-08-28T10:04:00.000Z',
        },
        {
          id: 'c2',
          semesterId: 's1',
          name: 'Calculus',
          creditHours: 3,
          gradeLetter: null,
          marksPct: 88.5,
          sortOrder: 20,
          createdAt: '2026-08-28T10:05:00.000Z',
        },
      ],
      customScales: [customScale5()],
      settings: {
        onboardingDone: true,
        themePreference: 'light',
        activeDegreeId: 'd2',
        hapticsEnabled: false,
        legalAcknowledged: true,
        lastBackupAt: '2026-08-28T10:06:00.000Z',
      },
    };

    const parsed = backupPayloadSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(normalizeBackupPayload(parsed.data)).toEqual({
      app: 'PakiGPA',
      schemaVersion: 1,
      exportedAt: ISO,
      degrees: [
        {
          id: 'd1',
          name: 'BSCS',
          scaleId: 'custom-5',
          totalCredits: 136,
          targetCgpa: 4.5,
          createdAt: '2026-08-28T10:01:00.000Z',
        },
        {
          id: 'd2',
          name: 'MSCS',
          scaleId: 'builtin-hec',
          totalCredits: null,
          targetCgpa: null,
          createdAt: '2026-08-28T10:02:00.000Z',
        },
      ],
      semesters: [
        {
          id: 's1',
          degreeId: 'd1',
          name: 'Semester 1',
          term: 'Fall 2025',
          sortOrder: 1,
          createdAt: '2026-08-28T10:03:00.000Z',
        },
      ],
      courses: [
        {
          id: 'c1',
          semesterId: 's1',
          name: 'Programming',
          creditHours: 4,
          gradeLetter: 'A',
          marksPct: null,
          sortOrder: 10,
          createdAt: '2026-08-28T10:04:00.000Z',
        },
        {
          id: 'c2',
          semesterId: 's1',
          name: 'Calculus',
          creditHours: 3,
          gradeLetter: null,
          marksPct: 88.5,
          sortOrder: 20,
          createdAt: '2026-08-28T10:05:00.000Z',
        },
      ],
      customScales: [
        {
          id: 'custom-5',
          name: 'Custom 5.0',
          university: 'Test University',
          kind: 'absolute',
          isBuiltin: false,
          grades: [
            { id: 'g1', letter: 'A', points: 5, minPct: 90, maxPct: null },
            { id: 'g2', letter: 'B', points: 4, minPct: 75, maxPct: 89.99 },
            { id: 'g3', letter: 'F', points: 0, minPct: 0, maxPct: 74.99 },
          ],
          note: '5.0 scale',
          createdAt: ISO,
        },
      ],
      settings: {
        onboardingDone: true,
        themePreference: 'light',
        activeDegreeId: 'd2',
        hapticsEnabled: false,
        legalAcknowledged: true,
        lastBackupAt: '2026-08-28T10:06:00.000Z',
      },
    });
  });
});

describe('orderCourses', () => {
  it('assigns 1..n per semester in original order when sortOrder is missing', () => {
    const input = [
      { id: 'c1', semesterId: 's1' },
      { id: 'c2', semesterId: 's1' },
      { id: 'c3', semesterId: 's2' },
    ];
    expect(orderCourses(input).map(({ id, sortOrder }) => ({ id, sortOrder }))).toEqual([
      { id: 'c1', sortOrder: 1 },
      { id: 'c2', sortOrder: 2 },
      { id: 'c3', sortOrder: 1 },
    ]);
  });

  it('preserves present unique sortOrder values verbatim', () => {
    const input = [
      { id: 'c1', semesterId: 's1', sortOrder: 10 },
      { id: 'c2', semesterId: 's1', sortOrder: 20 },
    ];
    expect(orderCourses(input).map(({ id, sortOrder }) => ({ id, sortOrder }))).toEqual([
      { id: 'c1', sortOrder: 10 },
      { id: 'c2', sortOrder: 20 },
    ]);

    const reversed = [
      { id: 'c1', semesterId: 's1', sortOrder: 20 },
      { id: 'c2', semesterId: 's1', sortOrder: 10 },
    ];
    expect(orderCourses(reversed).map(({ id, sortOrder }) => ({ id, sortOrder }))).toEqual([
      { id: 'c1', sortOrder: 20 },
      { id: 'c2', sortOrder: 10 },
    ]);
  });

  it('renumbers duplicate sortOrder values within a semester deterministically', () => {
    const input = [
      { id: 'c1', semesterId: 's1', sortOrder: 2 },
      { id: 'c2', semesterId: 's1', sortOrder: 1 },
      { id: 'c3', semesterId: 's1', sortOrder: 1 },
    ];
    expect(orderCourses(input).map(({ id, sortOrder }) => ({ id, sortOrder }))).toEqual([
      { id: 'c2', sortOrder: 1 },
      { id: 'c3', sortOrder: 2 },
      { id: 'c1', sortOrder: 3 },
    ]);

    const allSame = [
      { id: 'a', semesterId: 's1', sortOrder: 5 },
      { id: 'b', semesterId: 's1', sortOrder: 5 },
    ];
    expect(orderCourses(allSame).map(({ id, sortOrder }) => ({ id, sortOrder }))).toEqual([
      { id: 'a', sortOrder: 1 },
      { id: 'b', sortOrder: 2 },
    ]);
  });

  it('keeps sortOrder values in different semesters independent', () => {
    const input = [
      { id: 'a', semesterId: 's1', sortOrder: 1 },
      { id: 'b', semesterId: 's1', sortOrder: 2 },
      { id: 'c', semesterId: 's2', sortOrder: 1 },
      { id: 'd', semesterId: 's2', sortOrder: 2 },
    ];
    expect(orderCourses(input).map(({ id, sortOrder }) => ({ id, sortOrder }))).toEqual([
      { id: 'a', sortOrder: 1 },
      { id: 'b', sortOrder: 2 },
      { id: 'c', sortOrder: 1 },
      { id: 'd', sortOrder: 2 },
    ]);

    const oneSemesterDuplicated = [
      { id: 'a', semesterId: 's1', sortOrder: 1 },
      { id: 'b', semesterId: 's1', sortOrder: 1 },
      { id: 'c', semesterId: 's2', sortOrder: 1 },
      { id: 'd', semesterId: 's2', sortOrder: 2 },
    ];
    expect(orderCourses(oneSemesterDuplicated).map(({ id, sortOrder }) => ({ id, sortOrder }))).toEqual([
      { id: 'a', sortOrder: 1 },
      { id: 'b', sortOrder: 2 },
      { id: 'c', sortOrder: 1 },
      { id: 'd', sortOrder: 2 },
    ]);
  });
});

describe('backupPayloadSchema validation rejections', () => {
  it('rejects a wrong app identifier or unsupported schemaVersion', () => {
    expect(acceptsPayload({ ...basePayload(), app: 'OtherApp' })).toBe(false);
    expect(acceptsPayload({ ...basePayload(), schemaVersion: 2 })).toBe(false);
  });

  it('rejects duplicate degree, semester and course IDs', () => {
    const degree = minimalDegree();
    expect(acceptsPayload({ ...basePayload(), degrees: [degree, { ...degree, name: 'MSCS' }] })).toBe(false);

    const semester = minimalSemester();
    expect(acceptsPayload({
      ...basePayload(),
      semesters: [semester, { ...semester, sortOrder: 2 }],
    })).toBe(false);

    const course = minimalCourse();
    expect(acceptsPayload({
      ...basePayload(),
      courses: [course, { ...course, name: 'OOP' }],
    })).toBe(false);
  });

  it('rejects duplicate custom scale IDs and collisions with built-in scale IDs', () => {
    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({ id: 'custom-5' }), customScale5({ id: 'custom-5', name: 'Duplicate' })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({ id: 'builtin-hec' })],
    })).toBe(false);
  });

  it('rejects orphaned references and unknown scales', () => {
    expect(acceptsPayload({
      ...basePayload(),
      semesters: [minimalSemester({ degreeId: 'ghost' })],
      courses: [],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      courses: [minimalCourse({ semesterId: 'ghost' })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      degrees: [minimalDegree({ scaleId: 'ghost-scale' })],
    })).toBe(false);
  });

  it('rejects a degree targetCgpa above its scale maximum, but allows it on a 5.0 scale', () => {
    expect(acceptsPayload({
      ...basePayload(),
      degrees: [minimalDegree({ targetCgpa: 4.5 })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      degrees: [minimalDegree({ scaleId: 'custom-5', targetCgpa: 4.5 })],
      customScales: [customScale5()],
    })).toBe(true);
  });

  it('rejects custom scales flagged built-in, with duplicate grade ids, duplicate letters, or one grade', () => {
    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({ isBuiltin: true })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({
        grades: [
          { id: 'dup', letter: 'A', points: 5, minPct: 90, maxPct: null },
          { id: 'dup', letter: 'B', points: 4, minPct: 0, maxPct: 89.99 },
        ],
      })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({
        grades: [
          { id: 'g1', letter: 'A', points: 5, minPct: 90, maxPct: null },
          { id: 'g2', letter: 'a', points: 4, minPct: 0, maxPct: 89.99 },
        ],
      })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({
        grades: [{ id: 'g1', letter: 'A', points: 5, minPct: 0, maxPct: null }],
      })],
    })).toBe(false);
  });

  it('rejects custom scales with inverted, overlapping, gapped or incomplete bands', () => {
    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({
        grades: [
          { id: 'g1', letter: 'A', points: 5, minPct: 90, maxPct: 80 },
          { id: 'g2', letter: 'F', points: 0, minPct: 0, maxPct: 89.99 },
        ],
      })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({
        grades: [
          { id: 'g1', letter: 'A', points: 5, minPct: 85, maxPct: 100 },
          { id: 'g2', letter: 'B', points: 4, minPct: 75, maxPct: 89.99 },
          { id: 'g3', letter: 'F', points: 0, minPct: 0, maxPct: 74.99 },
        ],
      })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({
        grades: [
          { id: 'g1', letter: 'A', points: 5, minPct: 90, maxPct: 100 },
          { id: 'g2', letter: 'B', points: 4, minPct: 80, maxPct: 89.99 },
          { id: 'g3', letter: 'F', points: 0, minPct: 0, maxPct: 69.99 },
        ],
      })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      customScales: [customScale5({
        grades: [
          { id: 'g1', letter: 'A', points: 5, minPct: 85, maxPct: 95 },
          { id: 'g2', letter: 'F', points: 0, minPct: 0, maxPct: 84.99 },
        ],
      })],
    })).toBe(false);
  });

  it('rejects marks outside 0-100', () => {
    expect(acceptsPayload({
      ...basePayload(),
      courses: [minimalCourse({ gradeLetter: null, marksPct: 101 })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      courses: [minimalCourse({ gradeLetter: null, marksPct: -1 })],
    })).toBe(false);
  });

  it('rejects zero, negative or excessive credit hours', () => {
    expect(acceptsPayload({
      ...basePayload(),
      courses: [minimalCourse({ creditHours: 0 })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      courses: [minimalCourse({ creditHours: -1 })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      courses: [minimalCourse({ creditHours: 24.5 })],
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      courses: [minimalCourse({ creditHours: 25 })],
    })).toBe(false);
  });

  it('rejects an invalid settings theme', () => {
    expect(acceptsPayload({
      ...basePayload(),
      settings: baseSettings({ themePreference: 'purple' }),
    })).toBe(false);

    expect(acceptsPayload({
      ...basePayload(),
      settings: baseSettings({ themePreference: 'system' }),
    })).toBe(true);
  });
});

describe('backupDumpSchema', () => {
  it('accepts legacy data without settings or course sortOrder', () => {
    const dump = minimalDump();
    expect(Object.prototype.hasOwnProperty.call(dump, 'settings')).toBe(false);
    expect(acceptsDump(dump)).toBe(true);
  });

  it('rejects duplicate course IDs, orphan references and unknown scales', () => {
    expect(acceptsDump({
      ...minimalDump(),
      courses: [minimalCourse(), minimalCourse({ name: 'OOP' })],
    })).toBe(false);

    expect(acceptsDump({
      ...minimalDump(),
      semesters: [minimalSemester({ degreeId: 'ghost-degree' })],
    })).toBe(false);

    expect(acceptsDump({
      ...minimalDump(),
      courses: [minimalCourse({ semesterId: 'ghost-semester' })],
    })).toBe(false);

    expect(acceptsDump({
      ...minimalDump(),
      degrees: [minimalDegree({ scaleId: 'ghost-scale' })],
    })).toBe(false);
  });

  it('does not require settings, unlike backupPayloadSchema', () => {
    const dump = minimalDump();
    expect(acceptsDump(dump)).toBe(true);
    expect(acceptsPayload(dump)).toBe(false);

    const payloadWithoutSettings = basePayload();
    delete payloadWithoutSettings.settings;
    expect(acceptsPayload(payloadWithoutSettings)).toBe(false);
  });
});
