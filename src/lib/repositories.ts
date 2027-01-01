import type { Course, Degree, GradingScale, ScaleKind, Semester } from '@/types';
import { getDb } from './database';
import { writeQueue } from './writeQueue';
import { newId } from './id';
import { BUILTIN_SCALES } from './builtinScales';
import { backupDumpSchema, orderCourses, storedScaleGradesSchema } from './validation';

/**
 * Repository for degrees, semesters, courses and custom scales.
 * All writes are serialized through the shared write-queue; reads are
 * synchronous single-connection queries. Screens never import this module
 * directly — they go through the AppContext store.
 */

const nowIso = (): string => new Date().toISOString();

/* ------------------------------------------------------------------ */
/* Row types + mappers                                                 */
/* ------------------------------------------------------------------ */

interface DegreeRow {
  id: string;
  name: string;
  scale_id: string;
  total_credits: number | null;
  target_cgpa: number | null;
  created_at: string;
}

interface SemesterRow {
  id: string;
  degree_id: string;
  name: string;
  term: string | null;
  sort_order: number;
  created_at: string;
}

interface CourseRow {
  id: string;
  semester_id: string;
  name: string;
  credit_hours: number;
  grade_letter: string | null;
  marks_pct: number | null;
  sort_order: number;
  created_at: string;
}

interface CustomScaleRow {
  id: string;
  name: string;
  university: string | null;
  kind: string;
  grades_json: string;
  note: string | null;
  created_at: string;
}

const mapDegree = (r: DegreeRow): Degree => ({
  id: r.id,
  name: r.name,
  scaleId: r.scale_id,
  totalCredits: r.total_credits ?? null,
  targetCgpa: r.target_cgpa ?? null,
  createdAt: r.created_at,
});

const mapSemester = (r: SemesterRow): Semester => ({
  id: r.id,
  degreeId: r.degree_id,
  name: r.name,
  term: r.term,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
});

const mapCourse = (r: CourseRow): Course => ({
  id: r.id,
  semesterId: r.semester_id,
  name: r.name,
  creditHours: r.credit_hours,
  gradeLetter: r.grade_letter,
  marksPct: r.marks_pct,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
});

const SCALE_KINDS: readonly ScaleKind[] = ['absolute', 'relative', 'percentage'];

const mapCustomScale = (r: CustomScaleRow): GradingScale | null => {
  if (!SCALE_KINDS.includes(r.kind as ScaleKind)) {
    console.warn(`[PakiGPA] custom scale ${r.id} has invalid kind "${r.kind}" — quarantined`);
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(r.grades_json);
  } catch (error) {
    console.warn(`[PakiGPA] custom scale ${r.id} has unreadable grades_json — quarantined`, error);
    return null;
  }
  const parsed = storedScaleGradesSchema.safeParse(raw);
  if (!parsed.success) {
    console.warn(`[PakiGPA] custom scale ${r.id} failed grade validation — quarantined`);
    return null;
  }
  return {
    id: r.id,
    name: r.name,
    university: r.university,
    kind: r.kind as ScaleKind,
    isBuiltin: false,
    grades: parsed.data,
    note: r.note,
    createdAt: r.created_at,
  };
};

/** Validates a complete scale record before writing to custom_scales. */
function validateScaleForStorage(scale: GradingScale): boolean {
  if (scale.isBuiltin) return false;
  if (scale.id.trim().length === 0 || scale.name.trim().length === 0) return false;
  if (BUILTIN_SCALES.some((s) => s.id === scale.id)) return false;
  if (!SCALE_KINDS.includes(scale.kind)) return false;
  const grades = storedScaleGradesSchema.safeParse(scale.grades);
  return grades.success;
}

/* ------------------------------------------------------------------ */
/* Degrees                                                             */
/* ------------------------------------------------------------------ */

export function getAllDegrees(): Degree[] {
  const rows = getDb().getAllSync<DegreeRow>(
    'SELECT id, name, scale_id, total_credits, target_cgpa, created_at FROM degrees ORDER BY created_at ASC;',
  );
  return rows.map(mapDegree);
}

export function getDegreeById(id: string): Degree | null {
  const row = getDb().getFirstSync<DegreeRow>(
    'SELECT id, name, scale_id, total_credits, target_cgpa, created_at FROM degrees WHERE id = ?;',
    [id],
  );
  return row ? mapDegree(row) : null;
}

export function insertDegree(degree: Degree): Promise<boolean> {
  return writeQueue.run(async () => {
    if (degree.id.trim().length === 0 || degree.name.trim().length === 0) return false;
    try {
      const result = getDb().runSync(
        'INSERT INTO degrees (id, name, scale_id, total_credits, target_cgpa, created_at) VALUES (?, ?, ?, ?, ?, ?);',
        [degree.id, degree.name, degree.scaleId, degree.totalCredits, degree.targetCgpa, degree.createdAt],
      );
      return result.changes === 1;
    } catch (error) {
      console.error('[PakiGPA] insertDegree failed:', error);
      return false;
    }
  });
}

export function updateDegree(
  id: string,
  fields: { name?: string; scaleId?: string; totalCredits?: number | null; targetCgpa?: number | null },
): Promise<boolean> {
  return writeQueue.run(async () => {
    const existing = getDegreeById(id);
    if (!existing) return false;
    const nextName = fields.name ?? existing.name;
    if (nextName.trim().length === 0) return false;
    try {
      const result = getDb().runSync(
        'UPDATE degrees SET name = ?, scale_id = ?, total_credits = ?, target_cgpa = ? WHERE id = ?;',
        [
          nextName,
          fields.scaleId ?? existing.scaleId,
          fields.totalCredits !== undefined ? fields.totalCredits : existing.totalCredits,
          fields.targetCgpa !== undefined ? fields.targetCgpa : existing.targetCgpa,
          id,
        ],
      );
      return result.changes >= 1;
    } catch (error) {
      console.error('[PakiGPA] updateDegree failed:', error);
      return false;
    }
  });
}

export function deleteDegreeCascade(id: string): Promise<boolean> {
  return writeQueue.run(async () => {
    const existing = getDegreeById(id);
    if (!existing) return false;
    try {
      const db = getDb();
      db.withTransactionSync(() => {
        db.runSync(
          'DELETE FROM courses WHERE semester_id IN (SELECT id FROM semesters WHERE degree_id = ?);',
          [id],
        );
        db.runSync('DELETE FROM semesters WHERE degree_id = ?;', [id]);
        const deleted = db.runSync('DELETE FROM degrees WHERE id = ?;', [id]);
        if (deleted.changes !== 1) {
          throw new Error('degree row disappeared during delete');
        }
      });
      return true;
    } catch (error) {
      console.error('[PakiGPA] deleteDegreeCascade failed:', error);
      return false;
    }
  });
}

/* ------------------------------------------------------------------ */
/* Semesters                                                           */
/* ------------------------------------------------------------------ */

export function getSemestersByDegree(degreeId: string): Semester[] {
  const rows = getDb().getAllSync<SemesterRow>(
    'SELECT id, degree_id, name, term, sort_order, created_at FROM semesters WHERE degree_id = ? ORDER BY sort_order ASC;',
    [degreeId],
  );
  return rows.map(mapSemester);
}

export function getAllSemesters(): Semester[] {
  const rows = getDb().getAllSync<SemesterRow>(
    'SELECT id, degree_id, name, term, sort_order, created_at FROM semesters ORDER BY sort_order ASC;',
  );
  return rows.map(mapSemester);
}

export function getSemesterById(id: string): Semester | null {
  const row = getDb().getFirstSync<SemesterRow>(
    'SELECT id, degree_id, name, term, sort_order, created_at FROM semesters WHERE id = ?;',
    [id],
  );
  return row ? mapSemester(row) : null;
}

export function insertSemester(semester: Semester): Promise<boolean> {
  return writeQueue.run(async () => {
    if (semester.id.trim().length === 0 || semester.name.trim().length === 0) return false;
    try {
      const result = getDb().runSync(
        'INSERT INTO semesters (id, degree_id, name, term, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?);',
        [semester.id, semester.degreeId, semester.name, semester.term, semester.sortOrder, semester.createdAt],
      );
      return result.changes === 1;
    } catch (error) {
      console.error('[PakiGPA] insertSemester failed:', error);
      return false;
    }
  });
}

export function updateSemester(id: string, fields: { name?: string; term?: string | null }): Promise<boolean> {
  return writeQueue.run(async () => {
    const existing = getSemesterById(id);
    if (!existing) return false;
    const nextName = fields.name ?? existing.name;
    if (nextName.trim().length === 0) return false;
    try {
      const result = getDb().runSync('UPDATE semesters SET name = ?, term = ? WHERE id = ?;', [
        nextName,
        fields.term !== undefined ? fields.term : existing.term,
        id,
      ]);
      return result.changes >= 1;
    } catch (error) {
      console.error('[PakiGPA] updateSemester failed:', error);
      return false;
    }
  });
}

/** Deletes a semester and reindexes the remaining siblings' sort order. */
export function deleteSemester(id: string): Promise<boolean> {
  return writeQueue.run(async () => {
    const db = getDb();
    const existing = getSemesterById(id);
    if (!existing) return false;
    try {
      db.withTransactionSync(() => {
        db.runSync('DELETE FROM courses WHERE semester_id = ?;', [id]);
        const deleted = db.runSync('DELETE FROM semesters WHERE id = ?;', [id]);
        if (deleted.changes !== 1) {
          throw new Error('semester row disappeared during delete');
        }
        const remaining = getAllSemesters().filter((s) => s.degreeId === existing.degreeId);
        remaining.forEach((s, index) => {
          const updated = db.runSync('UPDATE semesters SET sort_order = ? WHERE id = ?;', [index + 1, s.id]);
          if (updated.changes !== 1) {
            throw new Error('semester reindex failed');
          }
        });
      });
      return true;
    } catch (error) {
      console.error('[PakiGPA] deleteSemester failed:', error);
      return false;
    }
  });
}

/** Moves a semester to a new 1-based position among its siblings. */
export function reorderSemester(id: string, newPosition: number): Promise<boolean> {
  return writeQueue.run(async () => {
    const db = getDb();
    const target = getSemesterById(id);
    if (!target) return false;
    try {
      const siblings = getAllSemesters().filter((s) => s.degreeId === target.degreeId);
      const ordered = [...siblings].sort((a, b) => a.sortOrder - b.sortOrder);
      const fromIndex = ordered.findIndex((s) => s.id === id);
      if (fromIndex < 0) return false;
      const clamped = Math.max(1, Math.min(ordered.length, Math.round(newPosition)));
      if (clamped === fromIndex + 1) return true; // already at target — no-op success
      const [moved] = ordered.splice(fromIndex, 1);
      if (!moved) return false;
      ordered.splice(clamped - 1, 0, moved);
      db.withTransactionSync(() => {
        ordered.forEach((s, index) => {
          const result = db.runSync('UPDATE semesters SET sort_order = ? WHERE id = ?;', [index + 1, s.id]);
          if (result.changes !== 1) {
            throw new Error('semester reorder failed');
          }
        });
      });
      return true;
    } catch (error) {
      console.error('[PakiGPA] reorderSemester failed:', error);
      return false;
    }
  });
}

/** Duplicates a semester and its courses with fresh IDs, preserving order. */
export function duplicateSemester(
  sourceId: string,
  newName: string,
  newSemesterId: string,
): Promise<boolean> {
  return writeQueue.run(async () => {
    const db = getDb();
    const source = getSemesterById(sourceId);
    if (!source) return false;
    if (newSemesterId.trim().length === 0 || newName.trim().length === 0) return false;
    try {
      const sourceCourses = getCoursesBySemester(sourceId);
      const maxOrder = getAllSemesters()
        .filter((s) => s.degreeId === source.degreeId)
        .reduce((max, s) => Math.max(max, s.sortOrder), 0);
      db.withTransactionSync(() => {
        const inserted = db.runSync(
          'INSERT INTO semesters (id, degree_id, name, term, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?);',
          [newSemesterId, source.degreeId, newName, source.term, maxOrder + 1, nowIso()],
        );
        if (inserted.changes !== 1) {
          throw new Error('semester copy insert failed');
        }
        for (const [index, c] of sourceCourses.entries()) {
          const copied = db.runSync(
            'INSERT INTO courses (id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
            [newId(), newSemesterId, c.name, c.creditHours, c.gradeLetter, c.marksPct, index + 1, nowIso()],
          );
          if (copied.changes !== 1) {
            throw new Error('course copy insert failed');
          }
        }
      });
      return true;
    } catch (error) {
      console.error('[PakiGPA] duplicateSemester failed:', error);
      return false;
    }
  });
}

/* ------------------------------------------------------------------ */
/* Courses                                                             */
/* ------------------------------------------------------------------ */

export function getCoursesBySemester(semesterId: string): Course[] {
  const rows = getDb().getAllSync<CourseRow>(
    'SELECT id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at FROM courses WHERE semester_id = ? ORDER BY sort_order ASC, created_at ASC;',
    [semesterId],
  );
  return rows.map(mapCourse);
}

export function getAllCourses(): Course[] {
  const rows = getDb().getAllSync<CourseRow>(
    'SELECT id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at FROM courses ORDER BY sort_order ASC, created_at ASC;',
  );
  return rows.map(mapCourse);
}

export function getCourseById(id: string): Course | null {
  const row = getDb().getFirstSync<CourseRow>(
    'SELECT id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at FROM courses WHERE id = ?;',
    [id],
  );
  return row ? mapCourse(row) : null;
}

export function insertCourse(course: Course): Promise<boolean> {
  return writeQueue.run(async () => {
    if (course.id.trim().length === 0 || course.semesterId.trim().length === 0) return false;
    if (course.name.trim().length === 0) return false;
    if (!Number.isFinite(course.creditHours) || course.creditHours <= 0) return false;
    try {
      const db = getDb();
      // Honor an explicitly supplied position (e.g. restore/add); fall back
      // to appending when it is missing or invalid. MySQL-style ties are
      // broken by created_at in the read query.
      const maxOrder = db
        .getFirstSync<{ max_order: number | null }>(
          'SELECT MAX(sort_order) AS max_order FROM courses WHERE semester_id = ?;',
          [course.semesterId],
        )?.max_order ?? 0;
      const supplied =
        Number.isInteger(course.sortOrder) && course.sortOrder > 0 ? course.sortOrder : null;
      const order = supplied ?? maxOrder + 1;
      const result = db.runSync(
        'INSERT INTO courses (id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
        [course.id, course.semesterId, course.name, course.creditHours, course.gradeLetter, course.marksPct, order, course.createdAt],
      );
      return result.changes === 1;
    } catch (error) {
      console.error('[PakiGPA] insertCourse failed:', error);
      return false;
    }
  });
}

export function updateCourse(
  id: string,
  fields: { name?: string; creditHours?: number; gradeLetter?: string | null; marksPct?: number | null },
): Promise<boolean> {
  return writeQueue.run(async () => {
    const existing = getCourseById(id);
    if (!existing) return false;
    const nextName = fields.name ?? existing.name;
    const nextCredits = fields.creditHours ?? existing.creditHours;
    if (nextName.trim().length === 0) return false;
    if (!Number.isFinite(nextCredits) || nextCredits <= 0) return false;
    try {
      const result = getDb().runSync(
        'UPDATE courses SET name = ?, credit_hours = ?, grade_letter = ?, marks_pct = ? WHERE id = ?;',
        [
          nextName,
          nextCredits,
          fields.gradeLetter !== undefined ? fields.gradeLetter : existing.gradeLetter,
          fields.marksPct !== undefined ? fields.marksPct : existing.marksPct,
          id,
        ],
      );
      return result.changes >= 1;
    } catch (error) {
      console.error('[PakiGPA] updateCourse failed:', error);
      return false;
    }
  });
}

export function deleteCourse(id: string): Promise<boolean> {
  return writeQueue.run(async () => {
    if (getCourseById(id) === null) return false;
    try {
      const result = getDb().runSync('DELETE FROM courses WHERE id = ?;', [id]);
      return result.changes === 1;
    } catch (error) {
      console.error('[PakiGPA] deleteCourse failed:', error);
      return false;
    }
  });
}

/* ------------------------------------------------------------------ */
/* Custom scales                                                       */
/* ------------------------------------------------------------------ */

export function getAllCustomScales(): GradingScale[] {
  const rows = getDb().getAllSync<CustomScaleRow>(
    'SELECT id, name, university, kind, grades_json, note, created_at FROM custom_scales ORDER BY created_at ASC;',
  );
  const out: GradingScale[] = [];
  for (const row of rows) {
    const mapped = mapCustomScale(row);
    if (mapped) out.push(mapped);
  }
  return out;
}

export function upsertCustomScale(scale: GradingScale): Promise<boolean> {
  return writeQueue.run(async () => {
    if (!validateScaleForStorage(scale)) return false;
    try {
      const result = getDb().runSync(
        `INSERT INTO custom_scales (id, name, university, kind, grades_json, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           university = excluded.university,
           kind = excluded.kind,
           grades_json = excluded.grades_json,
           note = excluded.note;`,
        [scale.id, scale.name, scale.university, scale.kind, JSON.stringify(scale.grades), scale.note, scale.createdAt],
      );
      return result.changes >= 1;
    } catch (error) {
      console.error('[PakiGPA] upsertCustomScale failed:', error);
      return false;
    }
  });
}

export function deleteCustomScale(id: string): Promise<boolean> {
  return writeQueue.run(async () => {
    const db = getDb();
    // Referential guard: degrees keep their scaleId without a FK, so refuse
    // deletion while any degree still evaluates against this scale.
    const inUse = db.getFirstSync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM degrees WHERE scale_id = ?;',
      [id],
    );
    if ((inUse?.count ?? 0) > 0) return false;
    const exists = db.getFirstSync<{ id: string }>(
      'SELECT id FROM custom_scales WHERE id = ?;',
      [id],
    );
    if (!exists) return false;
    try {
      const result = db.runSync('DELETE FROM custom_scales WHERE id = ?;', [id]);
      return result.changes === 1;
    } catch (error) {
      console.error('[PakiGPA] deleteCustomScale failed:', error);
      return false;
    }
  });
}

/* ------------------------------------------------------------------ */
/* Backup / restore                                                    */
/* ------------------------------------------------------------------ */

export interface RawDump {
  degrees: Degree[];
  semesters: Semester[];
  courses: Course[];
  customScales: GradingScale[];
}

export function dumpAll(): RawDump {
  return {
    degrees: getAllDegrees(),
    semesters: getAllSemesters(),
    courses: getAllCourses(),
    customScales: getAllCustomScales(),
  };
}

/**
 * Wipes all tables inside one transaction, then bulk-inserts the backup.
 * The dump is validated (integrity, unique IDs, scale references, order)
 * before any existing row is touched, so an invalid backup is a no-op.
 */
export function restoreAll(dump: RawDump): Promise<boolean> {
  return writeQueue.run(async () => {
    const parsed = backupDumpSchema.safeParse(dump);
    if (!parsed.success) {
      console.error('[PakiGPA] restoreAll rejected invalid dump:', parsed.error.issues[0]?.message);
      return false;
    }
    const data = parsed.data;
    const orderedCourses = orderCourses(data.courses);
    try {
      const db = getDb();
      db.withTransactionSync(() => {
        db.runSync('DELETE FROM courses;');
        db.runSync('DELETE FROM semesters;');
        db.runSync('DELETE FROM degrees;');
        db.runSync('DELETE FROM custom_scales;');
        for (const d of data.degrees) {
          const inserted = db.runSync(
            'INSERT INTO degrees (id, name, scale_id, total_credits, target_cgpa, created_at) VALUES (?, ?, ?, ?, ?, ?);',
            [d.id, d.name, d.scaleId, d.totalCredits ?? null, d.targetCgpa ?? null, d.createdAt],
          );
          if (inserted.changes !== 1) throw new Error('degree restore insert failed');
        }
        for (const s of data.semesters) {
          const inserted = db.runSync(
            'INSERT INTO semesters (id, degree_id, name, term, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?);',
            [s.id, s.degreeId, s.name, s.term, s.sortOrder, s.createdAt],
          );
          if (inserted.changes !== 1) throw new Error('semester restore insert failed');
        }
        for (const c of orderedCourses) {
          const inserted = db.runSync(
            'INSERT INTO courses (id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
            [c.id, c.semesterId, c.name, c.creditHours, c.gradeLetter, c.marksPct, c.sortOrder, c.createdAt],
          );
          if (inserted.changes !== 1) throw new Error('course restore insert failed');
        }
        for (const sc of data.customScales) {
          const inserted = db.runSync(
            'INSERT INTO custom_scales (id, name, university, kind, grades_json, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);',
            [sc.id, sc.name, sc.university, sc.kind, JSON.stringify(sc.grades), sc.note, sc.createdAt],
          );
          if (inserted.changes !== 1) throw new Error('custom scale restore insert failed');
        }
      });
      return true;
    } catch (error) {
      console.error('[PakiGPA] restoreAll failed:', error);
      return false;
    }
  });
}

/** Destroys every record (Settings > Clear All Data). */
export function wipeAllData(): Promise<boolean> {
  return writeQueue.run(async () => {
    try {
      const db = getDb();
      db.withTransactionSync(() => {
        db.runSync('DELETE FROM courses;');
        db.runSync('DELETE FROM semesters;');
        db.runSync('DELETE FROM degrees;');
        db.runSync('DELETE FROM custom_scales;');
      });
      return true;
    } catch (error) {
      console.error('[PakiGPA] wipeAllData failed:', error);
      return false;
    }
  });
}
