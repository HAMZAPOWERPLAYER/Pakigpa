/** @jest-environment node */
// expo-sqlite pulls in native modules (and expo-asset) that are unavailable
// under Jest. Tests inject a node:sqlite-backed AppDatabase instead, so the
// expo connection factory must never be reached.
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: () => {
    throw new Error('expo-sqlite must not be opened when a test database is injected');
  },
}));

import { setDbForTests } from '../../src/lib/database';
import {
  deleteCourse,
  deleteCustomScale,
  deleteDegreeCascade,
  deleteSemester,
  dumpAll,
  duplicateSemester,
  getAllCourses,
  getAllCustomScales,
  getAllDegrees,
  getAllSemesters,
  getCourseById,
  getCoursesBySemester,
  getDegreeById,
  getSemesterById,
  getSemestersByDegree,
  insertCourse,
  insertDegree,
  insertSemester,
  reorderSemester,
  restoreAll,
  updateCourse,
  updateDegree,
  updateSemester,
  upsertCustomScale,
  wipeAllData,
  type RawDump,
} from '../../src/lib/repositories';
import type { Course, Degree, GradingScale, ScaleKind, Semester } from '../../src/types';
import { closeActiveTestDb, createTestDb, makeCustomScale, TS, type TestDatabase } from '../helpers/testDatabase';

let db: TestDatabase;

beforeEach(() => {
  db = createTestDb();
  setDbForTests(db.adapter);
});

afterEach(() => {
  jest.restoreAllMocks();
  closeActiveTestDb();
  if (!db.isClosed()) db.adapter.closeSync();
});

/* ------------------------------------------------------------------ */
/* Fixture builders                                                    */
/* ------------------------------------------------------------------ */

const degree = (over: Partial<Degree> = {}): Degree => ({
  id: 'deg-1',
  name: 'BS Computer Science',
  scaleId: 'builtin-hec',
  totalCredits: null,
  targetCgpa: null,
  createdAt: TS.t1,
  ...over,
});

const semester = (over: Partial<Semester> = {}): Semester => ({
  id: 'sem-1',
  degreeId: 'deg-1',
  name: 'Semester 1',
  term: null,
  sortOrder: 1,
  createdAt: TS.t1,
  ...over,
});

const course = (over: Partial<Course> = {}): Course => ({
  id: 'crs-1',
  semesterId: 'sem-1',
  name: 'Course 1',
  creditHours: 3,
  gradeLetter: null,
  marksPct: null,
  sortOrder: 1,
  createdAt: TS.t1,
  ...over,
});

function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`Expected an item at index ${index}`);
  return item;
}

function rawCount(table: 'degrees' | 'semesters' | 'courses' | 'custom_scales'): number {
  const row = db.adapter.getFirstSync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table};`);
  return row?.count ?? 0;
}

function silenceExpectedErrors(): void {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
}

/* ------------------------------------------------------------------ */
/* 4. setDbForTests + repository integration                           */
/* ------------------------------------------------------------------ */

describe('setDbForTests and repository integration', () => {
  it('inserts and reads degrees with mapped fields including v2 columns', async () => {
    const d1 = degree({ id: 'deg-1', createdAt: TS.t1, totalCredits: null, targetCgpa: null });
    const d2 = degree({
      id: 'deg-2',
      name: 'BSc Electrical Engineering',
      scaleId: 'builtin-nust',
      totalCredits: 132,
      targetCgpa: 3.7,
      createdAt: TS.t2,
    });
    expect(await insertDegree(d2)).toBe(true);
    expect(await insertDegree(d1)).toBe(true);

    expect(getAllDegrees()).toEqual([d1, d2]);
    expect(getDegreeById('deg-1')).toEqual(d1);
    expect(getDegreeById('deg-2')).toEqual(d2);
    expect(getDegreeById('missing')).toBeNull();
  });

  it('inserts and reads semesters ordered by sortOrder with mapped columns', async () => {
    expect(await insertDegree(degree())).toBe(true);
    const s1 = semester({ id: 'sem-1', sortOrder: 1, term: 'Fall 2023', name: 'First', createdAt: TS.t1 });
    const s2 = semester({ id: 'sem-2', sortOrder: 2, term: null, name: 'Second', createdAt: TS.t2 });
    const other = semester({ id: 'sem-other', degreeId: 'deg-other', sortOrder: 1 });

    expect(await insertDegree(degree({ id: 'deg-other', createdAt: TS.t2 }))).toBe(true);
    // Insert in reverse order to prove ORDER BY sort_order.
    expect(await insertSemester(s2)).toBe(true);
    expect(await insertSemester(s1)).toBe(true);
    expect(await insertSemester(other)).toBe(true);

    expect(getSemestersByDegree('deg-1')).toEqual([s1, s2]);
    expect(getSemesterById('sem-1')).toEqual(s1);
    expect(getSemesterById('sem-2')).toEqual(s2);
    expect(getSemesterById('missing')).toBeNull();
    expect(getAllSemesters()).toHaveLength(3);
  });

  it('insertCourse appends order and honors explicit positive integer sortOrder', async () => {
    expect(await insertDegree(degree())).toBe(true);
    expect(await insertSemester(semester())).toBe(true);

    const c1 = course({ id: 'crs-1', name: 'A', sortOrder: 0, gradeLetter: 'A', marksPct: null, createdAt: TS.t1 });
    const c2 = course({ id: 'crs-2', name: 'B', sortOrder: -5, gradeLetter: null, marksPct: 82.5, createdAt: TS.t2 });
    const c3 = course({
      id: 'crs-3',
      name: 'C',
      sortOrder: 2.5,
      gradeLetter: 'B+',
      marksPct: 78.25,
      creditHours: 0.75,
      createdAt: TS.t3,
    });
    const c4 = course({ id: 'crs-4', name: 'D', sortOrder: 10, creditHours: 4, createdAt: TS.t4 });
    const c5 = course({ id: 'crs-5', name: 'E', sortOrder: 0, createdAt: TS.t5 });
    const c6 = course({ id: 'crs-6', name: 'F', sortOrder: 4, gradeLetter: 'A-', marksPct: 80, createdAt: TS.t6 });

    for (const c of [c1, c2, c3, c4, c5, c6]) {
      expect(await insertCourse(c)).toBe(true);
    }

    // 0 / negative / non-integer sortOrder fall back to append (max + 1);
    // explicit positive integers are honored verbatim (10 and 4).
    const rows = getCoursesBySemester('sem-1');
    expect(rows.map((r) => [r.id, r.sortOrder])).toEqual([
      ['crs-1', 1],
      ['crs-2', 2],
      ['crs-3', 3],
      ['crs-6', 4],
      ['crs-4', 10],
      ['crs-5', 11],
    ]);
    expect(getCourseById('crs-3')).toEqual(
      course({
        id: 'crs-3',
        name: 'C',
        sortOrder: 3,
        gradeLetter: 'B+',
        marksPct: 78.25,
        creditHours: 0.75,
        createdAt: TS.t3,
      }),
    );
    expect(getCourseById('crs-4')).toEqual(
      course({ id: 'crs-4', name: 'D', sortOrder: 10, creditHours: 4, createdAt: TS.t4 }),
    );
    expect(getCourseById('crs-2')).toEqual(
      course({ id: 'crs-2', name: 'B', sortOrder: 2, gradeLetter: null, marksPct: 82.5, createdAt: TS.t2 }),
    );
  });

  it('setDbForTests replaces and closes a previously injected database', async () => {
    expect(await insertDegree(degree())).toBe(true);
    const second = createTestDb();
    try {
      setDbForTests(second.adapter);
      expect(db.isClosed()).toBe(true);
      expect(getAllDegrees()).toEqual([]);
      expect(await insertDegree(degree({ id: 'deg-new' }))).toBe(true);
      expect(getAllDegrees().map((d) => d.id)).toEqual(['deg-new']);
    } finally {
      closeActiveTestDb();
      if (!second.isClosed()) second.adapter.closeSync();
    }
  });
});

/* ------------------------------------------------------------------ */
/* 5. Foreign key cascades                                             */
/* ------------------------------------------------------------------ */

describe('foreign key cascades (PRAGMA foreign_keys = ON)', () => {
  it('raw delete of a semester cascades to its courses', async () => {
    expect(await insertDegree(degree())).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-1', sortOrder: 1 }))).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-2', sortOrder: 2, createdAt: TS.t2 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-1', semesterId: 'sem-1', sortOrder: 1 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-2', semesterId: 'sem-1', sortOrder: 2 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-3', semesterId: 'sem-2', sortOrder: 1 }))).toBe(true);

    db.adapter.runSync('DELETE FROM semesters WHERE id = ?;', ['sem-1']);

    expect(getSemesterById('sem-1')).toBeNull();
    expect(getCoursesBySemester('sem-1')).toEqual([]);
    expect(getCourseById('crs-1')).toBeNull();
    expect(getCourseById('crs-2')).toBeNull();
    expect(getCourseById('crs-3')).toEqual(course({ id: 'crs-3', semesterId: 'sem-2', sortOrder: 1 }));
  });

  it('deleteSemester removes its courses and leaves other semesters intact', async () => {
    expect(await insertDegree(degree())).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-1', sortOrder: 1 }))).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-2', sortOrder: 2, createdAt: TS.t2 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-1', semesterId: 'sem-1', sortOrder: 1 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-2', semesterId: 'sem-2', sortOrder: 1 }))).toBe(true);

    expect(await deleteSemester('sem-1')).toBe(true);

    expect(getSemesterById('sem-1')).toBeNull();
    expect(getCourseById('crs-1')).toBeNull();
    expect(getCoursesBySemester('sem-1')).toEqual([]);
    expect(getCourseById('crs-2')).not.toBeNull();
    expect(getSemesterById('sem-2')).toMatchObject({ id: 'sem-2', sortOrder: 1 });
  });

  it('enforces foreign keys on raw orphan inserts', async () => {
    expect(() =>
      db.adapter.runSync(
        'INSERT INTO semesters (id, degree_id, name, term, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?);',
        ['sem-orphan', 'missing-degree', 'Orphan', null, 1, TS.t1],
      ),
    ).toThrow();
    expect(await insertDegree(degree())).toBe(true);
    expect(await insertSemester(semester())).toBe(true);
    expect(() =>
      db.adapter.runSync(
        'INSERT INTO courses (id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
        ['crs-orphan', 'missing-sem', 'Orphan', 3, null, null, 1, TS.t1],
      ),
    ).toThrow();
  });

  it('deleteDegreeCascade removes semesters and courses but keeps custom scales', async () => {
    const scale = makeCustomScale();
    expect(await upsertCustomScale(scale)).toBe(true);
    expect(await insertDegree(degree({ id: 'deg-1', scaleId: scale.id }))).toBe(true);
    expect(await insertDegree(degree({ id: 'deg-2', createdAt: TS.t2 }))).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-1', degreeId: 'deg-1', sortOrder: 1 }))).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-2', degreeId: 'deg-1', sortOrder: 2, createdAt: TS.t2 }))).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-3', degreeId: 'deg-2', sortOrder: 1, createdAt: TS.t3 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-1', semesterId: 'sem-1', sortOrder: 1 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-2', semesterId: 'sem-2', sortOrder: 1, createdAt: TS.t2 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-3', semesterId: 'sem-3', sortOrder: 1, createdAt: TS.t3 }))).toBe(true);

    expect(await deleteDegreeCascade('deg-1')).toBe(true);

    expect(getDegreeById('deg-1')).toBeNull();
    expect(getSemestersByDegree('deg-1')).toEqual([]);
    expect(getCourseById('crs-1')).toBeNull();
    expect(getCourseById('crs-2')).toBeNull();
    // Other degree untouched.
    expect(getDegreeById('deg-2')).not.toBeNull();
    expect(getSemesterById('sem-3')).not.toBeNull();
    expect(getCourseById('crs-3')).not.toBeNull();
    // Custom scale is never cascade-deleted with a degree.
    expect(getAllCustomScales()).toEqual([scale]);

    expect(await deleteDegreeCascade('deg-2')).toBe(true);
    expect(getAllSemesters()).toEqual([]);
    expect(getAllCourses()).toEqual([]);
    expect(getAllCustomScales()).toEqual([scale]);
    expect(rawCount('degrees')).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* 6. duplicateSemester                                                */
/* ------------------------------------------------------------------ */

describe('duplicateSemester', () => {
  async function seedDuplicateFixture(): Promise<{ sourceCourses: Course[] }> {
    expect(await insertDegree(degree())).toBe(true);
    // Non-contiguous source orders verify the copy is appended after the max.
    expect(await insertSemester(semester({ id: 'sem-1', name: 'Semester 1', term: 'Fall 2023', sortOrder: 2 }))).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-2', name: 'Semester 2', term: null, sortOrder: 7, createdAt: TS.t2 }))).toBe(true);
    expect(
      await insertCourse(
        course({
          id: 'crs-marks',
          semesterId: 'sem-1',
          name: 'Calculus I',
          creditHours: 3,
          gradeLetter: null,
          marksPct: 82.5,
          sortOrder: 5,
          createdAt: TS.t1,
        }),
      ),
    ).toBe(true);
    expect(
      await insertCourse(
        course({
          id: 'crs-letter',
          semesterId: 'sem-1',
          name: 'Programming Fundamentals',
          creditHours: 4,
          gradeLetter: 'A',
          marksPct: null,
          sortOrder: 9,
          createdAt: TS.t2,
        }),
      ),
    ).toBe(true);
    expect(
      await insertCourse(
        course({
          id: 'crs-s2',
          semesterId: 'sem-2',
          name: 'Other',
          sortOrder: 1,
          createdAt: TS.t3,
        }),
      ),
    ).toBe(true);
    return { sourceCourses: getCoursesBySemester('sem-1') };
  }

  it('copies a semester and its courses with fresh ids, preserved fields and order 1..n', async () => {
    const { sourceCourses } = await seedDuplicateFixture();
    const sourceSemester = getSemesterById('sem-1');
    const semester2Before = getSemesterById('sem-2');
    const otherCoursesBefore = getCoursesBySemester('sem-2');

    expect(await duplicateSemester('sem-1', 'Semester 1 Copy', 'sem-copy')).toBe(true);

    const copy = getSemesterById('sem-copy');
    expect(copy).not.toBeNull();
    if (!copy) return;
    expect(copy.id).toBe('sem-copy');
    expect(copy.degreeId).toBe('deg-1');
    expect(copy.name).toBe('Semester 1 Copy');
    expect(copy.term).toBe('Fall 2023');
    expect(copy.sortOrder).toBe(8); // max sibling order (7) + 1
    expect(typeof copy.createdAt).toBe('string');
    expect(Number.isNaN(Date.parse(copy.createdAt))).toBe(false);
    expect(new Date(copy.createdAt).toISOString()).toBe(copy.createdAt);

    expect(getSemestersByDegree('deg-1')).toEqual([sourceSemester, semester2Before, copy]);

    const copiedCourses = getCoursesBySemester('sem-copy');
    expect(copiedCourses).toHaveLength(2);
    const [first, second] = copiedCourses;
    if (!first || !second) return;

    expect([first.sortOrder, second.sortOrder]).toEqual([1, 2]);
    expect([first.name, second.name]).toEqual(['Calculus I', 'Programming Fundamentals']);
    expect([first.creditHours, second.creditHours]).toEqual([3, 4]);
    expect([first.gradeLetter, second.gradeLetter]).toEqual([null, 'A']);
    expect([first.marksPct, second.marksPct]).toEqual([82.5, null]);
    expect(first.semesterId).toBe('sem-copy');
    expect(second.semesterId).toBe('sem-copy');

    const originalIds = new Set(sourceCourses.map((c) => c.id));
    expect(originalIds.has(first.id)).toBe(false);
    expect(originalIds.has(second.id)).toBe(false);
    expect(first.id).not.toBe(second.id);
    for (const copied of copiedCourses) {
      expect(typeof copied.createdAt).toBe('string');
      expect(Number.isNaN(Date.parse(copied.createdAt))).toBe(false);
    }

    // Originals are untouched.
    expect(getSemesterById('sem-1')).toEqual(sourceSemester);
    expect(getSemesterById('sem-2')).toEqual(semester2Before);
    expect(getCoursesBySemester('sem-1')).toEqual(sourceCourses);
    expect(getCoursesBySemester('sem-2')).toEqual(otherCoursesBefore);
  });

  it('fails cleanly for a missing source or invalid names without changing data', async () => {
    const { sourceCourses } = await seedDuplicateFixture();
    const semesterIdsBefore = getAllSemesters().map((s) => s.id);

    expect(await duplicateSemester('missing', 'Copy', 'sem-new')).toBe(false);
    expect(await duplicateSemester('sem-1', '   ', 'sem-new')).toBe(false);
    expect(await duplicateSemester('sem-1', 'Copy', '')).toBe(false);
    expect(await duplicateSemester('sem-1', 'Copy', '   ')).toBe(false);

    expect(getAllSemesters().map((s) => s.id)).toEqual(semesterIdsBefore);
    expect(getCoursesBySemester('sem-1')).toEqual(sourceCourses);
    expect(getSemesterById('sem-new')).toBeNull();
  });

  it('rolls back cleanly when the target semester id already exists', async () => {
    silenceExpectedErrors();
    const { sourceCourses } = await seedDuplicateFixture();
    const semestersBefore = getAllSemesters();
    const coursesBefore = getAllCourses();

    expect(await duplicateSemester('sem-1', 'Collision', 'sem-2')).toBe(false);

    expect(getAllSemesters()).toEqual(semestersBefore);
    expect(getAllCourses()).toEqual(coursesBefore);
    expect(getCoursesBySemester('sem-1')).toEqual(sourceCourses);
    expect(getSemesterById('sem-2')).toMatchObject({ id: 'sem-2', name: 'Semester 2' });
    expect(rawCount('semesters')).toBe(2);
    expect(rawCount('courses')).toBe(3);
  });

  it('duplicates an empty semester without creating courses', async () => {
    expect(await insertDegree(degree())).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-empty', sortOrder: 4 }))).toBe(true);

    expect(await duplicateSemester('sem-empty', 'Empty Copy', 'sem-empty-copy')).toBe(true);
    expect(getCoursesBySemester('sem-empty-copy')).toEqual([]);
    expect(getSemesterById('sem-empty-copy')).toMatchObject({
      id: 'sem-empty-copy',
      degreeId: 'deg-1',
      name: 'Empty Copy',
      sortOrder: 5,
    });
    expect(getCoursesBySemester('sem-empty')).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* 7. Custom scale deletion guard + validation                         */
/* ------------------------------------------------------------------ */

describe('custom scales', () => {
  it('upserts, reads back and deletes an unreferenced custom scale', async () => {
    const scale = makeCustomScale();
    expect(await upsertCustomScale(scale)).toBe(true);
    expect(getAllCustomScales()).toEqual([scale]);
    expect(rawCount('custom_scales')).toBe(1);

    expect(await deleteCustomScale(scale.id)).toBe(true);
    expect(getAllCustomScales()).toEqual([]);
    expect(rawCount('custom_scales')).toBe(0);
    expect(await deleteCustomScale(scale.id)).toBe(false);
  });

  it('refuses deletion while a degree references the scale', async () => {
    const scale = makeCustomScale();
    expect(await upsertCustomScale(scale)).toBe(true);
    expect(await insertDegree(degree({ id: 'deg-custom', scaleId: scale.id, targetCgpa: 3.5 }))).toBe(true);

    expect(await deleteCustomScale(scale.id)).toBe(false);
    expect(getAllCustomScales()).toEqual([scale]);
    expect(getDegreeById('deg-custom')).not.toBeNull();

    // Still refused after the degree loses its reference via update.
    expect(await updateDegree('deg-custom', { scaleId: 'builtin-hec' })).toBe(true);
    expect(await deleteCustomScale(scale.id)).toBe(true);
    expect(getAllCustomScales()).toEqual([]);

    // And succeeds after the referencing degree is cascade-deleted.
    expect(await upsertCustomScale(scale)).toBe(true);
    expect(await updateDegree('deg-custom', { scaleId: scale.id })).toBe(true);
    expect(await deleteCustomScale(scale.id)).toBe(false);
    expect(await deleteDegreeCascade('deg-custom')).toBe(true);
    expect(await deleteCustomScale(scale.id)).toBe(true);
    expect(getAllCustomScales()).toEqual([]);
  });

  it('rejects invalid scale payloads without writing', async () => {
    silenceExpectedErrors();
    const valid = makeCustomScale();
    const invalidScales: GradingScale[] = [
      { ...valid, id: 'builtin-hec' }, // builtin id collision
      { ...valid, id: 'custom-scale-2', isBuiltin: true }, // builtin flag
      { ...valid, id: '   ' }, // empty id
      { ...valid, id: 'custom-scale-2', name: '   ' }, // empty name
      { ...valid, id: 'custom-scale-2', kind: 'bogus' as unknown as ScaleKind },
      { ...valid, id: 'custom-scale-2', grades: [] },
      { ...valid, id: 'custom-scale-2', grades: [at(valid.grades, 0)] },
      {
        ...valid,
        id: 'custom-scale-2',
        grades: [
          { id: 'g1', letter: 'A', points: 4, minPct: 85, maxPct: null },
          { id: 'g2', letter: 'a', points: 3, minPct: 0, maxPct: 84.99 }, // duplicate letter (case-insensitive)
        ],
      },
      {
        ...valid,
        id: 'custom-scale-2',
        grades: [
          { id: 'g1', letter: 'A', points: 4, minPct: 80, maxPct: null },
          { id: 'g2', letter: 'F', points: 0, minPct: 0, maxPct: 70 }, // gap 70-80
        ],
      },
      {
        ...valid,
        id: 'custom-scale-2',
        grades: [
          { id: 'g1', letter: 'A', points: 4, minPct: 50, maxPct: null },
          { id: 'g2', letter: 'F', points: 0, minPct: 0, maxPct: 60 }, // overlap 50-60
        ],
      },
      {
        ...valid,
        id: 'custom-scale-2',
        grades: [
          { id: 'g1', letter: 'A', points: 4, minPct: 85, maxPct: null },
          { id: 'g1', letter: 'F', points: 0, minPct: 0, maxPct: 84.99 }, // duplicate grade id
        ],
      },
      {
        ...valid,
        id: 'custom-scale-2',
        grades: [
          { id: 'g1', letter: 'A', points: 4, minPct: 85, maxPct: null },
          { id: 'g2', letter: 'F', points: 0, minPct: null, maxPct: null }, // mixed bands
        ],
      },
      {
        ...valid,
        id: 'custom-scale-2',
        grades: [
          { id: 'g1', letter: 'A', points: 4, minPct: 70, maxPct: 60 },
          { id: 'g2', letter: 'F', points: 0, minPct: 0, maxPct: 100 },
        ],
      },
    ];

    for (const candidate of invalidScales) {
      expect(await upsertCustomScale(candidate)).toBe(false);
    }
    expect(getAllCustomScales()).toEqual([]);
    expect(rawCount('custom_scales')).toBe(0);

    // A valid upsert followed by a rejected update leaves the stored row intact.
    expect(await upsertCustomScale(valid)).toBe(true);
    expect(await upsertCustomScale({ ...valid, name: 'Changed', grades: [] })).toBe(false);
    expect(getAllCustomScales()).toEqual([valid]);

    // A valid upsert with the same id updates the mutable fields.
    const changed: GradingScale = {
      ...valid,
      name: 'Renamed Scale',
      university: null,
      kind: 'relative',
      note: 'updated note',
      grades: [
        { id: 'cg-1', letter: 'A', points: 4, minPct: 90, maxPct: null },
        { id: 'cg-2', letter: 'B', points: 3, minPct: 80, maxPct: 89.99 },
        { id: 'cg-3', letter: 'C', points: 2, minPct: 70, maxPct: 79.99 },
        { id: 'cg-4', letter: 'F', points: 0, minPct: 0, maxPct: 69.99 },
      ],
    };
    expect(await upsertCustomScale(changed)).toBe(true);
    const [stored] = getAllCustomScales();
    expect(stored).toBeDefined();
    expect(stored).toMatchObject({
      id: valid.id,
      name: 'Renamed Scale',
      university: null,
      kind: 'relative',
      note: 'updated note',
      isBuiltin: false,
      createdAt: valid.createdAt,
      grades: changed.grades,
    });
    expect(rawCount('custom_scales')).toBe(1);
  });

  it('quarantines corrupt custom-scale rows instead of crashing', async () => {
    silenceExpectedErrors();
    const valid = makeCustomScale();
    expect(await upsertCustomScale(valid)).toBe(true);
    const insert = db.raw.prepare(
      'INSERT INTO custom_scales (id, name, university, kind, grades_json, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);',
    );
    insert.run('bad-kind', 'Bad Kind', null, 'nonsense', JSON.stringify(valid.grades), null, TS.t2);
    insert.run('bad-json', 'Bad JSON', null, 'absolute', '{not json', null, TS.t3);
    insert.run('bad-grades', 'Bad Grades', null, 'absolute', '[]', null, TS.t4);

    expect(getAllCustomScales()).toEqual([valid]);
  });
});

/* ------------------------------------------------------------------ */
/* 8. Restore round-trip and validation                                */
/* ------------------------------------------------------------------ */

async function seedBaseline(): Promise<RawDump> {
  const scale = makeCustomScale();
  expect(await upsertCustomScale(scale)).toBe(true);
  expect(
    await insertDegree(
      degree({ id: 'deg-1', name: 'BS Computer Science', scaleId: 'builtin-hec', createdAt: TS.t1 }),
    ),
  ).toBe(true);
  expect(
    await insertDegree(
      degree({
        id: 'deg-2',
        name: 'BSc Electrical Engineering',
        scaleId: scale.id,
        totalCredits: 136,
        targetCgpa: 3.75,
        createdAt: TS.t2,
      }),
    ),
  ).toBe(true);
  expect(
    await insertSemester(semester({ id: 'sem-1', degreeId: 'deg-1', name: 'Semester 1', term: 'Fall 2023', sortOrder: 1 })),
  ).toBe(true);
  expect(
    await insertSemester(
      semester({ id: 'sem-2', degreeId: 'deg-2', name: 'First Term', term: null, sortOrder: 2, createdAt: TS.t2 }),
    ),
  ).toBe(true);
  expect(
    await insertCourse(
      course({ id: 'crs-1', semesterId: 'sem-1', name: 'Programming', creditHours: 4, gradeLetter: 'A', sortOrder: 1 }),
    ),
  ).toBe(true);
  expect(
    await insertCourse(
      course({
        id: 'crs-2',
        semesterId: 'sem-2',
        name: 'Circuits',
        creditHours: 3.5,
        gradeLetter: null,
        marksPct: 77.25,
        sortOrder: 1,
        createdAt: TS.t2,
      }),
    ),
  ).toBe(true);
  const baseline = dumpAll();
  expect(baseline.degrees).toHaveLength(2);
  expect(baseline.semesters).toHaveLength(2);
  expect(baseline.courses).toHaveLength(2);
  expect(baseline.customScales).toHaveLength(1);
  return baseline;
}

describe('backup restore round-trip', () => {
  it('dumpAll → wipe/overwrite → restoreAll reproduces the dump exactly', async () => {
    const scale = makeCustomScale();
    expect(await upsertCustomScale(scale)).toBe(true);

    const dA = degree({
      id: 'deg-a',
      name: 'BS Computer Science',
      scaleId: 'builtin-hec',
      totalCredits: null,
      targetCgpa: null,
      createdAt: TS.t1,
    });
    const dB = degree({
      id: 'deg-b',
      name: 'BSc Electrical Engineering',
      scaleId: scale.id,
      totalCredits: 136,
      targetCgpa: 3.75,
      createdAt: TS.t2,
    });
    expect(await insertDegree(dA)).toBe(true);
    expect(await insertDegree(dB)).toBe(true);

    // Distinct sortOrders across degrees keep the global ORDER BY deterministic.
    const sA1 = semester({ id: 'sem-a1', degreeId: 'deg-a', name: 'Semester 1', term: 'Fall 2023', sortOrder: 1, createdAt: TS.t1 });
    const sB1 = semester({ id: 'sem-b1', degreeId: 'deg-b', name: 'First Term', term: null, sortOrder: 2, createdAt: TS.t3 });
    const sA2 = semester({ id: 'sem-a2', degreeId: 'deg-a', name: 'Semester 2', term: 'Spring 2024', sortOrder: 3, createdAt: TS.t2 });
    expect(await insertSemester(sA1)).toBe(true);
    expect(await insertSemester(sB1)).toBe(true);
    expect(await insertSemester(sA2)).toBe(true);

    const courses: Course[] = [
      course({ id: 'crs-1', semesterId: 'sem-a1', name: 'Programming Fundamentals', creditHours: 4.0, gradeLetter: 'A', marksPct: null, sortOrder: 1, createdAt: TS.t1 }),
      course({ id: 'crs-2', semesterId: 'sem-a1', name: 'Calculus I', creditHours: 3.0, gradeLetter: null, marksPct: 82.5, sortOrder: 2, createdAt: TS.t2 }),
      course({ id: 'crs-3', semesterId: 'sem-a1', name: 'Physics Lab', creditHours: 0.75, gradeLetter: 'B+', marksPct: 78.25, sortOrder: 3, createdAt: TS.t3 }),
      course({ id: 'crs-4', semesterId: 'sem-a2', name: 'Data Structures', creditHours: 3.0, gradeLetter: 'A-', marksPct: null, sortOrder: 1, createdAt: TS.t4 }),
      course({ id: 'crs-5', semesterId: 'sem-a2', name: 'Discrete Math', creditHours: 3.0, gradeLetter: null, marksPct: null, sortOrder: 2, createdAt: TS.t5 }),
      course({ id: 'crs-6', semesterId: 'sem-b1', name: 'Circuit Analysis', creditHours: 3.5, gradeLetter: 'B', marksPct: 77.75, sortOrder: 1, createdAt: TS.t6 }),
    ];
    for (const c of courses) {
      expect(await insertCourse(c)).toBe(true);
    }

    const original = dumpAll();
    expect(original.degrees).toHaveLength(2);
    expect(original.semesters).toHaveLength(3);
    expect(original.courses).toHaveLength(6);
    expect(original.customScales).toEqual([scale]);
    expect(original.degrees.find((d) => d.id === 'deg-a')).toEqual(dA);
    expect(original.degrees.find((d) => d.id === 'deg-b')).toEqual(dB);

    // Overwrite with different data (extra rows + mutated fields).
    expect(await insertDegree(degree({ id: 'deg-extra', name: 'Extra', createdAt: TS.t6 }))).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-extra', degreeId: 'deg-extra', name: 'Extra Sem', sortOrder: 9, createdAt: TS.t6 }))).toBe(true);
    expect(await insertCourse(course({ id: 'crs-extra', semesterId: 'sem-extra', name: 'Extra Course', sortOrder: 1, createdAt: TS.t6 }))).toBe(true);
    expect(await updateDegree('deg-a', { name: 'Mutated', totalCredits: 999, targetCgpa: 1.0 })).toBe(true);
    expect(await updateCourse('crs-1', { name: 'Mutated Course', marksPct: 10 })).toBe(true);

    expect(await restoreAll(original)).toBe(true);
    expect(dumpAll()).toEqual(original);

    // Wipe then restore onto an empty database.
    expect(await wipeAllData()).toBe(true);
    expect(dumpAll()).toEqual({ degrees: [], semesters: [], courses: [], customScales: [] });
    expect(await restoreAll(original)).toBe(true);
    expect(dumpAll()).toEqual(original);

    // Raw stored values keep exact numeric/string representations.
    expect(
      db.adapter.getAllSync(
        'SELECT id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at FROM courses ORDER BY id ASC;',
      ),
    ).toEqual([
      { id: 'crs-1', name: 'Programming Fundamentals', credit_hours: 4, grade_letter: 'A', marks_pct: null, sort_order: 1, created_at: TS.t1 },
      { id: 'crs-2', name: 'Calculus I', credit_hours: 3, grade_letter: null, marks_pct: 82.5, sort_order: 2, created_at: TS.t2 },
      { id: 'crs-3', name: 'Physics Lab', credit_hours: 0.75, grade_letter: 'B+', marks_pct: 78.25, sort_order: 3, created_at: TS.t3 },
      { id: 'crs-4', name: 'Data Structures', credit_hours: 3, grade_letter: 'A-', marks_pct: null, sort_order: 1, created_at: TS.t4 },
      { id: 'crs-5', name: 'Discrete Math', credit_hours: 3, grade_letter: null, marks_pct: null, sort_order: 2, created_at: TS.t5 },
      { id: 'crs-6', name: 'Circuit Analysis', credit_hours: 3.5, grade_letter: 'B', marks_pct: 77.75, sort_order: 1, created_at: TS.t6 },
    ]);
  });
});

describe('restoreAll validation rejects bad dumps as a no-op', () => {
  beforeEach(() => {
    silenceExpectedErrors();
  });

  async function expectNoop(baseline: RawDump, bad: unknown): Promise<void> {
    const result = await restoreAll(bad as RawDump);
    expect(result).toBe(false);
    expect(dumpAll()).toEqual(baseline);
    expect(rawCount('degrees')).toBe(baseline.degrees.length);
    expect(rawCount('semesters')).toBe(baseline.semesters.length);
    expect(rawCount('courses')).toBe(baseline.courses.length);
    expect(rawCount('custom_scales')).toBe(baseline.customScales.length);
  }

  it('rejects duplicate degree ids', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      degrees: baseline.degrees.map((d, i) => (i === 1 ? { ...d, id: at(baseline.degrees, 0).id } : d)),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects duplicate semester ids', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      semesters: baseline.semesters.map((s, i) => (i === 1 ? { ...s, id: at(baseline.semesters, 0).id } : s)),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects duplicate course ids', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      courses: baseline.courses.map((c, i) => (i === 1 ? { ...c, id: at(baseline.courses, 0).id } : c)),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects a semester referencing a missing degree', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      semesters: baseline.semesters.map((s, i) => (i === 0 ? { ...s, degreeId: 'missing-degree' } : s)),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects a course referencing a missing semester', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      courses: baseline.courses.map((c, i) => (i === 0 ? { ...c, semesterId: 'missing-semester' } : c)),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects a degree referencing an unknown grading scale', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      degrees: baseline.degrees.map((d, i) => (i === 0 ? { ...d, scaleId: 'no-such-scale' } : d)),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects a custom scale flagged as builtin', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      customScales: baseline.customScales.map((s) => ({ ...s, isBuiltin: true })),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects a custom scale whose id collides with a builtin scale', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      // Keep the degree reference on the custom id so the only failure is the collision.
      customScales: baseline.customScales.map((s) => ({ ...s, id: 'builtin-hec' })),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects targetCgpa above the scale maximum (4.5 on 4.0 HEC)', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      degrees: baseline.degrees.map((d, i) => (i === 0 ? { ...d, targetCgpa: 4.5 } : d)),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects targetCgpa above a custom scale maximum', async () => {
    const baseline = await seedBaseline();
    const bad = {
      ...baseline,
      degrees: baseline.degrees.map((d, i) => (i === 1 ? { ...d, targetCgpa: 4.01 } : d)),
    };
    await expectNoop(baseline, bad);
  });

  it('rejects schema-invalid rows (bad marks, credits, sort order)', async () => {
    const baseline = await seedBaseline();
    const badMarks = {
      ...baseline,
      courses: baseline.courses.map((c, i) => (i === 0 ? { ...c, marksPct: 101 } : c)),
    };
    await expectNoop(baseline, badMarks);

    const badCredits = {
      ...baseline,
      courses: baseline.courses.map((c, i) => (i === 0 ? { ...c, creditHours: 25 } : c)),
    };
    await expectNoop(baseline, badCredits);

    const badOrder = {
      ...baseline,
      semesters: baseline.semesters.map((s, i) => (i === 0 ? { ...s, sortOrder: 1.5 } : s)),
    };
    await expectNoop(baseline, badOrder);
  });

  it('accepts duplicate semester names and boundary targetCgpa equal to scale max', async () => {
    const baseline = await seedBaseline();
    const second = at(baseline.semesters, 0);
    const dump: RawDump = {
      ...baseline,
      degrees: baseline.degrees.map((d, i) => (i === 0 ? { ...d, targetCgpa: 4.0 } : d)),
      semesters: [...baseline.semesters, { ...second, id: 'sem-dup-name', sortOrder: 3 }],
    };
    expect(await restoreAll(dump)).toBe(true);
    expect(dumpAll()).toEqual(dump);
    const names = getSemestersByDegree(at(dump.semesters, 0).degreeId).map((s) => s.name);
    expect(names).toEqual(['Semester 1', 'Semester 1']);
  });
});

/* ------------------------------------------------------------------ */
/* 9. Legacy backup restore (courses without sortOrder)                */
/* ------------------------------------------------------------------ */

describe('legacy backup restore without course sortOrder', () => {
  it('assigns deterministic 1..n order per semester from array position and fills v2 degree defaults', async () => {
    const legacyDump: unknown = {
      degrees: [
        {
          id: 'deg-legacy',
          name: 'Legacy Degree',
          scaleId: 'builtin-hec',
          // totalCredits / targetCgpa intentionally omitted (pre-v1.1 backups)
          createdAt: TS.t1,
        },
      ],
      semesters: [
        { id: 'sem-a', degreeId: 'deg-legacy', name: 'First', term: null, sortOrder: 1, createdAt: TS.t1 },
        { id: 'sem-b', degreeId: 'deg-legacy', name: 'Second', term: 'Spring', sortOrder: 2, createdAt: TS.t2 },
      ],
      courses: [
        // sem-a: legacy courses with no sortOrder property at all
        { id: 'c-a1', semesterId: 'sem-a', name: 'Course A1', creditHours: 3.5, gradeLetter: null, marksPct: 88.25, createdAt: TS.t1 },
        { id: 'c-a2', semesterId: 'sem-a', name: 'Course A2', creditHours: 2.0, gradeLetter: 'A', marksPct: null, createdAt: TS.t2 },
        { id: 'c-a3', semesterId: 'sem-a', name: 'Course A3', creditHours: 1.0, gradeLetter: 'B', marksPct: 71, createdAt: TS.t3 },
        // sem-b: explicit unique sortOrders are preserved verbatim
        { id: 'c-b1', semesterId: 'sem-b', name: 'Course B1', creditHours: 3.0, gradeLetter: 'B+', marksPct: 78, sortOrder: 5, createdAt: TS.t4 },
        { id: 'c-b2', semesterId: 'sem-b', name: 'Course B2', creditHours: 3.0, gradeLetter: null, marksPct: null, sortOrder: 2, createdAt: TS.t5 },
      ],
      customScales: [],
    };

    expect(await restoreAll(legacyDump as RawDump)).toBe(true);

    const restoredDegree = getDegreeById('deg-legacy');
    expect(restoredDegree).toEqual({
      id: 'deg-legacy',
      name: 'Legacy Degree',
      scaleId: 'builtin-hec',
      totalCredits: null,
      targetCgpa: null,
      createdAt: TS.t1,
    });

    const semACourses = getCoursesBySemester('sem-a');
    expect(semACourses.map((c) => [c.id, c.name, c.sortOrder, c.creditHours, c.gradeLetter, c.marksPct])).toEqual([
      ['c-a1', 'Course A1', 1, 3.5, null, 88.25],
      ['c-a2', 'Course A2', 2, 2.0, 'A', null],
      ['c-a3', 'Course A3', 3, 1.0, 'B', 71],
    ]);
    expect(semACourses.map((c) => c.createdAt)).toEqual([TS.t1, TS.t2, TS.t3]);

    const semBCourses = getCoursesBySemester('sem-b');
    expect(semBCourses.map((c) => [c.id, c.sortOrder])).toEqual([
      ['c-b2', 2],
      ['c-b1', 5],
    ]);
  });

  it('renumbers duplicate or partially-missing sortOrders to 1..n deterministically', async () => {
    const legacyDump: unknown = {
      degrees: [
        { id: 'd1', name: 'Degree', scaleId: 'builtin-hec', totalCredits: null, targetCgpa: null, createdAt: TS.t1 },
      ],
      semesters: [{ id: 's1', degreeId: 'd1', name: 'Sem', term: null, sortOrder: 1, createdAt: TS.t1 }],
      courses: [
        { id: 'c1', semesterId: 's1', name: 'One', creditHours: 3, gradeLetter: 'A', marksPct: null, sortOrder: 2, createdAt: TS.t1 },
        { id: 'c2', semesterId: 's1', name: 'Two', creditHours: 3, gradeLetter: 'A', marksPct: null, createdAt: TS.t2 },
        { id: 'c3', semesterId: 's1', name: 'Three', creditHours: 3, gradeLetter: 'A', marksPct: null, sortOrder: 2, createdAt: TS.t3 },
      ],
      customScales: [],
    };

    expect(await restoreAll(legacyDump as RawDump)).toBe(true);

    const rows = getCoursesBySemester('s1');
    expect(rows).toHaveLength(3);
    expect(rows.map((c) => c.sortOrder)).toEqual([1, 2, 3]);
    // Defined orders sort ahead of missing ones, ties keep original index.
    expect(rows.map((c) => c.id)).toEqual(['c1', 'c3', 'c2']);
    // Existing rows are replaced, not merged.
    expect(rawCount('courses')).toBe(3);
  });
});

/* ------------------------------------------------------------------ */
/* 10. wipeAllData                                                     */
/* ------------------------------------------------------------------ */

describe('wipeAllData', () => {
  it('empties all four tables and returns true', async () => {
    const baseline = await seedBaseline();
    expect(baseline.degrees).toHaveLength(2);
    expect(rawCount('degrees')).toBe(2);
    expect(rawCount('semesters')).toBe(2);
    expect(rawCount('courses')).toBe(2);
    expect(rawCount('custom_scales')).toBe(1);

    expect(await wipeAllData()).toBe(true);

    expect(getAllDegrees()).toEqual([]);
    expect(getAllSemesters()).toEqual([]);
    expect(getAllCourses()).toEqual([]);
    expect(getAllCustomScales()).toEqual([]);
    expect(dumpAll()).toEqual({ degrees: [], semesters: [], courses: [], customScales: [] });
    expect(rawCount('degrees')).toBe(0);
    expect(rawCount('semesters')).toBe(0);
    expect(rawCount('courses')).toBe(0);
    expect(rawCount('custom_scales')).toBe(0);

    // Idempotent on an already-empty database.
    expect(await wipeAllData()).toBe(true);
    expect(dumpAll()).toEqual({ degrees: [], semesters: [], courses: [], customScales: [] });
  });
});

/* ------------------------------------------------------------------ */
/* 11. Repository failure paths + semester reorder                     */
/* ------------------------------------------------------------------ */

describe('repository failure paths', () => {
  it('returns false for updates/deletes of nonexistent rows', async () => {
    expect(await updateDegree('missing', { name: 'X' })).toBe(false);
    expect(await deleteDegreeCascade('missing')).toBe(false);
    expect(await updateSemester('missing', { name: 'X' })).toBe(false);
    expect(await deleteSemester('missing')).toBe(false);
    expect(await reorderSemester('missing', 1)).toBe(false);
    expect(await updateCourse('missing', { name: 'X' })).toBe(false);
    expect(await deleteCourse('missing')).toBe(false);
    expect(await deleteCustomScale('missing')).toBe(false);
  });

  it('rejects inserts with duplicate ids, blank fields or invalid values', async () => {
    silenceExpectedErrors();
    const d = degree();
    expect(await insertDegree(d)).toBe(true);
    expect(await insertDegree(d)).toBe(false); // duplicate id
    expect(await insertDegree(degree({ id: '   ' }))).toBe(false);
    expect(await insertDegree(degree({ id: 'deg-blank', name: '   ' }))).toBe(false);

    const s = semester();
    expect(await insertSemester(s)).toBe(true);
    expect(await insertSemester(s)).toBe(false); // duplicate id
    expect(await insertSemester(semester({ id: 'sem-blank', name: '' }))).toBe(false);
    expect(await insertSemester(semester({ id: 'sem-orphan', degreeId: 'missing-degree' }))).toBe(false); // FK
    expect(getSemesterById('sem-orphan')).toBeNull();

    const c = course();
    expect(await insertCourse(c)).toBe(true);
    expect(await insertCourse(c)).toBe(false); // duplicate id
    expect(await insertCourse(course({ id: 'crs-blank', name: '  ' }))).toBe(false);
    expect(await insertCourse(course({ id: 'crs-zero', creditHours: 0 }))).toBe(false);
    expect(await insertCourse(course({ id: 'crs-neg', creditHours: -3 }))).toBe(false);
    expect(await insertCourse(course({ id: 'crs-nan', creditHours: Number.NaN }))).toBe(false);
    expect(await insertCourse(course({ id: 'crs-inf', creditHours: Number.POSITIVE_INFINITY }))).toBe(false);
    expect(await insertCourse(course({ id: 'crs-orphan', semesterId: 'missing-sem' }))).toBe(false);
    expect(await insertCourse(course({ id: '   ' }))).toBe(false);
    expect(await insertCourse(course({ id: 'crs-blank-sem', semesterId: '  ' }))).toBe(false);

    expect(getAllDegrees()).toHaveLength(1);
    expect(getAllSemesters()).toHaveLength(1);
    expect(getAllCourses()).toHaveLength(1);
    expect(getCourseById('crs-orphan')).toBeNull();
  });

  it('validates update fields and preserves existing values on failure', async () => {
    silenceExpectedErrors();
    expect(await insertDegree(degree({ id: 'deg-u', totalCredits: 120, targetCgpa: 3.0 }))).toBe(true);
    expect(await insertSemester(semester({ id: 'sem-u', degreeId: 'deg-u', term: 'Fall', sortOrder: 1 }))).toBe(true);
    expect(
      await insertCourse(course({ id: 'crs-u', semesterId: 'sem-u', creditHours: 3, gradeLetter: 'B', marksPct: 72, sortOrder: 1 })),
    ).toBe(true);

    const degreeBefore = getDegreeById('deg-u');
    const semesterBefore = getSemesterById('sem-u');
    const courseBefore = getCourseById('crs-u');

    expect(await updateDegree('deg-u', { name: '   ' })).toBe(false);
    expect(getDegreeById('deg-u')).toEqual(degreeBefore);

    expect(await updateSemester('sem-u', { name: '' })).toBe(false);
    expect(getSemesterById('sem-u')).toEqual(semesterBefore);

    expect(await updateCourse('crs-u', { name: '   ' })).toBe(false);
    expect(await updateCourse('crs-u', { creditHours: 0 })).toBe(false);
    expect(await updateCourse('crs-u', { creditHours: -1 })).toBe(false);
    expect(await updateCourse('crs-u', { creditHours: Number.NaN })).toBe(false);
    expect(getCourseById('crs-u')).toEqual(courseBefore);

    // Partial updates keep unspecified fields; explicit null clears nullable fields.
    expect(await updateDegree('deg-u', { name: 'Renamed' })).toBe(true);
    expect(getDegreeById('deg-u')).toMatchObject({ name: 'Renamed', totalCredits: 120, targetCgpa: 3.0 });
    expect(await updateDegree('deg-u', { totalCredits: null, targetCgpa: 3.5 })).toBe(true);
    expect(getDegreeById('deg-u')).toMatchObject({ name: 'Renamed', totalCredits: null, targetCgpa: 3.5 });

    expect(await updateSemester('sem-u', { term: null })).toBe(true);
    expect(getSemesterById('sem-u')).toMatchObject({ name: 'Semester 1', term: null });
    expect(await updateSemester('sem-u', { name: 'Renamed Sem', term: 'Spring' })).toBe(true);
    expect(getSemesterById('sem-u')).toMatchObject({ name: 'Renamed Sem', term: 'Spring' });

    expect(await updateCourse('crs-u', { creditHours: 4 })).toBe(true);
    expect(getCourseById('crs-u')).toMatchObject({ creditHours: 4, gradeLetter: 'B', marksPct: 72, name: 'Course 1' });
    expect(await updateCourse('crs-u', { gradeLetter: null, marksPct: 65.5 })).toBe(true);
    expect(getCourseById('crs-u')).toMatchObject({ creditHours: 4, gradeLetter: null, marksPct: 65.5 });
  });

  it('deleteCourse and deleteSemester return false when already deleted', async () => {
    expect(await insertDegree(degree())).toBe(true);
    expect(await insertSemester(semester())).toBe(true);
    expect(await insertCourse(course())).toBe(true);

    expect(await deleteCourse('crs-1')).toBe(true);
    expect(await deleteCourse('crs-1')).toBe(false);
    expect(await deleteSemester('sem-1')).toBe(true);
    expect(await deleteSemester('sem-1')).toBe(false);
  });
});

describe('semester reorder and reindex', () => {
  async function seedFourSemesters(): Promise<void> {
    expect(await insertDegree(degree({ id: 'deg-a', name: 'Degree A', createdAt: TS.t1 }))).toBe(true);
    expect(await insertDegree(degree({ id: 'deg-b', name: 'Degree B', createdAt: TS.t2 }))).toBe(true);
    const a = [
      semester({ id: 'sem-a', degreeId: 'deg-a', name: 'A', sortOrder: 1, createdAt: TS.t1 }),
      semester({ id: 'sem-b', degreeId: 'deg-a', name: 'B', sortOrder: 2, createdAt: TS.t2 }),
      semester({ id: 'sem-c', degreeId: 'deg-a', name: 'C', sortOrder: 3, createdAt: TS.t3 }),
      semester({ id: 'sem-d', degreeId: 'deg-a', name: 'D', sortOrder: 4, createdAt: TS.t4 }),
      semester({ id: 'sem-e', degreeId: 'deg-b', name: 'E', sortOrder: 1, createdAt: TS.t1 }),
      semester({ id: 'sem-f', degreeId: 'deg-b', name: 'F', sortOrder: 2, createdAt: TS.t2 }),
    ];
    for (const s of a) {
      expect(await insertSemester(s)).toBe(true);
    }
  }

  function orderOf(degreeId: string): string[] {
    return getSemestersByDegree(degreeId).map((s) => s.id);
  }

  function sortOrdersOf(degreeId: string): number[] {
    return getSemestersByDegree(degreeId).map((s) => s.sortOrder);
  }

  it('moves a semester to the requested position and reindexes 1..n', async () => {
    await seedFourSemesters();
    expect(orderOf('deg-a')).toEqual(['sem-a', 'sem-b', 'sem-c', 'sem-d']);

    expect(await reorderSemester('sem-c', 1)).toBe(true);
    expect(orderOf('deg-a')).toEqual(['sem-c', 'sem-a', 'sem-b', 'sem-d']);
    expect(sortOrdersOf('deg-a')).toEqual([1, 2, 3, 4]);

    expect(await reorderSemester('sem-c', 3)).toBe(true);
    expect(orderOf('deg-a')).toEqual(['sem-a', 'sem-b', 'sem-c', 'sem-d']);
    expect(sortOrdersOf('deg-a')).toEqual([1, 2, 3, 4]);

    // Other degree is untouched.
    expect(orderOf('deg-b')).toEqual(['sem-e', 'sem-f']);
    expect(sortOrdersOf('deg-b')).toEqual([1, 2]);
  });

  it('clamps positions below 1 and above the sibling count, and rounds fractions', async () => {
    await seedFourSemesters();

    expect(await reorderSemester('sem-a', -10)).toBe(true);
    expect(orderOf('deg-a')).toEqual(['sem-a', 'sem-b', 'sem-c', 'sem-d']);
    expect(sortOrdersOf('deg-a')).toEqual([1, 2, 3, 4]);

    expect(await reorderSemester('sem-a', 0)).toBe(true);
    expect(orderOf('deg-a')).toEqual(['sem-a', 'sem-b', 'sem-c', 'sem-d']);

    expect(await reorderSemester('sem-a', 999)).toBe(true);
    expect(orderOf('deg-a')).toEqual(['sem-b', 'sem-c', 'sem-d', 'sem-a']);
    expect(sortOrdersOf('deg-a')).toEqual([1, 2, 3, 4]);

    expect(await reorderSemester('sem-b', 1.5)).toBe(true); // rounds to 2
    expect(orderOf('deg-a')).toEqual(['sem-c', 'sem-b', 'sem-d', 'sem-a']);
    expect(sortOrdersOf('deg-a')).toEqual([1, 2, 3, 4]);

    expect(await reorderSemester('sem-c', 4.4)).toBe(true); // rounds to 4
    expect(orderOf('deg-a')).toEqual(['sem-b', 'sem-d', 'sem-a', 'sem-c']);
    expect(sortOrdersOf('deg-a')).toEqual([1, 2, 3, 4]);
  });

  it('no-ops successfully when already at target and leaves data unchanged on missing ids', async () => {
    await seedFourSemesters();
    const before = getAllSemesters();

    expect(await reorderSemester('sem-b', 2)).toBe(true);
    expect(getAllSemesters()).toEqual(before);

    expect(await reorderSemester('missing', 1)).toBe(false);
    expect(getAllSemesters()).toEqual(before);
  });

  it('deleteSemester reindexes remaining siblings within its degree only', async () => {
    await seedFourSemesters();

    expect(await deleteSemester('sem-b')).toBe(true);
    expect(orderOf('deg-a')).toEqual(['sem-a', 'sem-c', 'sem-d']);
    expect(sortOrdersOf('deg-a')).toEqual([1, 2, 3]);
    expect(orderOf('deg-b')).toEqual(['sem-e', 'sem-f']);
    expect(sortOrdersOf('deg-b')).toEqual([1, 2]);

    expect(await deleteSemester('sem-a')).toBe(true);
    expect(orderOf('deg-a')).toEqual(['sem-c', 'sem-d']);
    expect(sortOrdersOf('deg-a')).toEqual([1, 2]);

    expect(await deleteSemester('sem-d')).toBe(true);
    expect(orderOf('deg-a')).toEqual(['sem-c']);
    expect(sortOrdersOf('deg-a')).toEqual([1]);
    expect(orderOf('deg-b')).toEqual(['sem-e', 'sem-f']);
  });
});
