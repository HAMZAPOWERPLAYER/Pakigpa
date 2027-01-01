/** @jest-environment node */
// expo-sqlite pulls in native modules (and expo-asset) that are unavailable
// under Jest. Tests inject a node:sqlite-backed AppDatabase instead, so the
// expo connection factory must never be reached.
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: () => {
    throw new Error('expo-sqlite must not be opened when a test database is injected');
  },
}));

import { migrateDatabase, type AppDatabase } from '../../src/lib/database';
import { makeCustomScale, TS, createTestDb, closeActiveTestDb, type TestDatabase } from '../helpers/testDatabase';

/**
 * Exact v1 schema text from MIGRATIONS[0] in src/lib/database.ts. Kept as a
 * frozen fixture so future migration edits cannot silently mask a broken
 * upgrade path from an existing v1 install.
 */
const V1_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS degrees (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    scale_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS semesters (
    id TEXT PRIMARY KEY NOT NULL,
    degree_id TEXT NOT NULL REFERENCES degrees(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    term TEXT,
    sort_order INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_semesters_degree ON semesters(degree_id, sort_order);

  CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY NOT NULL,
    semester_id TEXT NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    credit_hours REAL NOT NULL,
    grade_letter TEXT,
    marks_pct REAL,
    sort_order INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_courses_semester ON courses(semester_id, sort_order);

  CREATE TABLE IF NOT EXISTS custom_scales (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    university TEXT,
    kind TEXT NOT NULL,
    grades_json TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL
  );
`;

const openDbs: TestDatabase[] = [];

function freshDb(): TestDatabase {
  const db = createTestDb();
  openDbs.push(db);
  return db;
}

function columnNames(db: AppDatabase, table: string): string[] {
  return db.getAllSync<{ name: string }>(`PRAGMA table_info(${table});`).map((c) => c.name);
}

function tableNames(db: AppDatabase): string[] {
  return db
    .getAllSync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name;",
    )
    .map((t) => t.name);
}

function indexNames(db: AppDatabase): string[] {
  return db
    .getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%';")
    .map((i) => i.name)
    .sort();
}

afterEach(() => {
  closeActiveTestDb();
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db && !db.isClosed()) {
      db.adapter.closeSync();
    }
  }
});

describe('node:sqlite AppDatabase adapter', () => {
  it('returns { changes, lastInsertRowId } with camelCase keys', () => {
    const db = freshDb();
    db.adapter.execSync('CREATE TABLE items (id INTEGER PRIMARY KEY, label TEXT);');
    const first = db.adapter.runSync('INSERT INTO items (label) VALUES (?);', ['alpha']);
    expect(first).toEqual({ changes: 1, lastInsertRowId: 1 });
    const second = db.adapter.runSync('INSERT INTO items (label) VALUES (?);', ['beta']);
    expect(second).toEqual({ changes: 1, lastInsertRowId: 2 });
    const updated = db.adapter.runSync('UPDATE items SET label = ? WHERE id = ?;', ['gamma', 1]);
    expect(updated.changes).toBe(1);
    const noMatch = db.adapter.runSync('UPDATE items SET label = ? WHERE id = ?;', ['x', 999]);
    expect(noMatch).toEqual({ changes: 0, lastInsertRowId: 2 });
  });

  it('binds string, number and null values and returns plain row objects', () => {
    const db = freshDb();
    db.adapter.execSync(
      'CREATE TABLE sample (id TEXT PRIMARY KEY, n REAL, s TEXT, nullable TEXT);',
    );
    db.adapter.runSync('INSERT INTO sample (id, n, s, nullable) VALUES (?, ?, ?, ?);', [
      'a',
      3.5,
      'hello',
      null,
    ]);
    const row = db.adapter.getFirstSync<{ id: string; n: number; s: string; nullable: string | null }>(
      'SELECT * FROM sample WHERE id = ?;',
      ['a'],
    );
    expect(row).toEqual({ id: 'a', n: 3.5, s: 'hello', nullable: null });
    expect(row).not.toBeNull();
    expect(Object.getPrototypeOf(row)).toBe(Object.prototype);
    expect(db.adapter.getFirstSync('SELECT * FROM sample WHERE id = ?;', ['missing'])).toBeNull();
  });

  it('handles PRAGMA queries through getFirstSync/getAllSync', () => {
    const db = freshDb();
    expect(db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;')).toEqual({
      user_version: 0,
    });
    const info = db.adapter.getAllSync<{ name: string }>('PRAGMA table_info(degrees);');
    expect(info).toEqual([]);
  });

  it('commits and rolls back withTransactionSync', () => {
    const db = freshDb();
    db.adapter.execSync('CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT NOT NULL);');
    db.adapter.withTransactionSync(() => {
      db.adapter.runSync('INSERT INTO t (v) VALUES (?);', ['kept']);
    });
    expect(db.adapter.getAllSync('SELECT * FROM t;')).toHaveLength(1);

    expect(() => {
      db.adapter.withTransactionSync(() => {
        db.adapter.runSync('INSERT INTO t (v) VALUES (?);', ['rolled back']);
        throw new Error('boom');
      });
    }).toThrow('boom');
    expect(db.adapter.getAllSync<{ v: string }>('SELECT v FROM t;')).toEqual([{ v: 'kept' }]);
    expect(db.isInTransaction()).toBe(false);
  });

  it('runs nested withTransactionSync inside the outer transaction', () => {
    const db = freshDb();
    db.adapter.execSync('CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT NOT NULL);');
    expect(() => {
      db.adapter.withTransactionSync(() => {
        db.adapter.withTransactionSync(() => {
          db.adapter.runSync('INSERT INTO t (v) VALUES (?);', ['nested']);
        });
        // Nested block must not have committed the outer transaction.
        expect(db.adapter.getAllSync('SELECT * FROM t;')).toHaveLength(1);
        throw new Error('outer rollback');
      });
    }).toThrow('outer rollback');
    expect(db.adapter.getAllSync('SELECT * FROM t;')).toEqual([]);
    expect(db.isInTransaction()).toBe(false);

    db.adapter.withTransactionSync(() => {
      db.adapter.withTransactionSync(() => {
        db.adapter.runSync('INSERT INTO t (v) VALUES (?);', ['nested-ok']);
      });
    });
    expect(db.adapter.getAllSync<{ v: string }>('SELECT v FROM t;')).toEqual([{ v: 'nested-ok' }]);
  });

  it('enforces foreign keys when PRAGMA foreign_keys = ON is executed', () => {
    const db = freshDb();
    db.adapter.execSync('PRAGMA foreign_keys = ON;');
    db.adapter.execSync(
      'CREATE TABLE parent (id TEXT PRIMARY KEY); CREATE TABLE child (id TEXT PRIMARY KEY, parent_id TEXT NOT NULL REFERENCES parent(id) ON DELETE CASCADE);',
    );
    expect(() =>
      db.adapter.runSync('INSERT INTO child (id, parent_id) VALUES (?, ?);', ['c1', 'missing']),
    ).toThrow();
    db.adapter.runSync('INSERT INTO parent (id) VALUES (?);', ['p1']);
    db.adapter.runSync('INSERT INTO child (id, parent_id) VALUES (?, ?);', ['c1', 'p1']);
    db.adapter.runSync('DELETE FROM parent WHERE id = ?;', ['p1']);
    expect(db.adapter.getAllSync('SELECT * FROM child;')).toEqual([]);
  });
});

describe('migrateDatabase — fresh install (v0 → latest)', () => {
  it('creates all tables, columns, indexes and sets pragmas', () => {
    const db = freshDb();
    migrateDatabase(db.adapter);

    expect(tableNames(db.adapter)).toEqual(['courses', 'custom_scales', 'degrees', 'semesters']);
    expect(columnNames(db.adapter, 'degrees').sort()).toEqual([
      'created_at',
      'id',
      'name',
      'scale_id',
      'target_cgpa',
      'total_credits',
    ]);
    expect(columnNames(db.adapter, 'semesters').sort()).toEqual([
      'created_at',
      'degree_id',
      'id',
      'name',
      'sort_order',
      'term',
    ]);
    expect(columnNames(db.adapter, 'courses').sort()).toEqual([
      'created_at',
      'credit_hours',
      'grade_letter',
      'id',
      'marks_pct',
      'name',
      'semester_id',
      'sort_order',
    ]);
    expect(columnNames(db.adapter, 'custom_scales').sort()).toEqual([
      'created_at',
      'grades_json',
      'id',
      'kind',
      'name',
      'note',
      'university',
    ]);

    expect(indexNames(db.adapter)).toEqual(['idx_courses_semester', 'idx_semesters_degree']);

    expect(db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;')).toEqual({
      user_version: 2,
    });
    expect(db.adapter.getFirstSync<{ foreign_keys: number }>('PRAGMA foreign_keys;')).toEqual({
      foreign_keys: 1,
    });
  });

  it('adds v2 degree columns as nullable REAL columns defaulting to NULL', () => {
    const db = freshDb();
    migrateDatabase(db.adapter);

    const info = db.adapter.getAllSync<{
      name: string;
      type: string;
      notnull: number;
      dflt_value: string | null;
    }>('PRAGMA table_info(degrees);');
    const totalCredits = info.find((c) => c.name === 'total_credits');
    const targetCgpa = info.find((c) => c.name === 'target_cgpa');
    expect(totalCredits).toMatchObject({ type: 'REAL', notnull: 0, dflt_value: null });
    expect(targetCgpa).toMatchObject({ type: 'REAL', notnull: 0, dflt_value: null });

    // A legacy-shaped insert (no v2 columns) yields NULLs.
    db.adapter.runSync(
      'INSERT INTO degrees (id, name, scale_id, created_at) VALUES (?, ?, ?, ?);',
      ['d1', 'Legacy Degree', 'builtin-hec', TS.t1],
    );
    expect(
      db.adapter.getFirstSync('SELECT total_credits, target_cgpa FROM degrees WHERE id = ?;', ['d1']),
    ).toEqual({ total_credits: null, target_cgpa: null });
  });

  it('enables foreign key enforcement on the connection', () => {
    const db = freshDb();
    migrateDatabase(db.adapter);
    expect(() =>
      db.adapter.runSync(
        'INSERT INTO semesters (id, degree_id, name, term, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?);',
        ['s-orphan', 'no-such-degree', 'Sem', null, 1, TS.t1],
      ),
    ).toThrow();
  });
});

describe('migrateDatabase — v1 fixture upgrade (v1 → latest)', () => {
  function buildV1Fixture(db: TestDatabase, userVersion: number): void {
    db.raw.exec(V1_SCHEMA_SQL);
    db.raw.exec(`PRAGMA user_version = ${userVersion};`);

    const insertDegree = db.raw.prepare(
      'INSERT INTO degrees (id, name, scale_id, created_at) VALUES (?, ?, ?, ?);',
    );
    insertDegree.run('deg-cs', 'BS Computer Science', 'builtin-hec', TS.t1);
    insertDegree.run('deg-ee', 'BSc Electrical Engineering', 'custom-scale-1', TS.t2);

    const insertSemester = db.raw.prepare(
      'INSERT INTO semesters (id, degree_id, name, term, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?);',
    );
    insertSemester.run('sem-cs-1', 'deg-cs', 'Semester 1', 'Fall 2023', 1, TS.t1);
    insertSemester.run('sem-cs-2', 'deg-cs', 'Semester 2', 'Spring 2024', 2, TS.t2);
    insertSemester.run('sem-ee-1', 'deg-ee', 'First Term', null, 1, TS.t3);

    const insertCourse = db.raw.prepare(
      'INSERT INTO courses (id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
    );
    // letter-only
    insertCourse.run('crs-pf', 'sem-cs-1', 'Programming Fundamentals', 4.0, 'A', null, 2, TS.t1);
    // marks-only
    insertCourse.run('crs-calc', 'sem-cs-1', 'Calculus I', 3.0, null, 82.5, 1, TS.t2);
    // both marks and letter
    insertCourse.run('crs-circuits', 'sem-ee-1', 'Circuit Analysis', 3.5, 'B+', 78.25, 3, TS.t3);
    // neither
    insertCourse.run('crs-workshop', 'sem-ee-1', 'Workshop', 1.0, null, null, 4, TS.t4);

    const scale = makeCustomScale();
    db.raw
      .prepare(
        'INSERT INTO custom_scales (id, name, university, kind, grades_json, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);',
      )
      .run(
        scale.id,
        scale.name,
        scale.university,
        scale.kind,
        JSON.stringify(scale.grades),
        'stored note',
        scale.createdAt,
      );
  }

  const expectedDegrees = [
    {
      id: 'deg-cs',
      name: 'BS Computer Science',
      scale_id: 'builtin-hec',
      created_at: TS.t1,
      total_credits: null,
      target_cgpa: null,
    },
    {
      id: 'deg-ee',
      name: 'BSc Electrical Engineering',
      scale_id: 'custom-scale-1',
      created_at: TS.t2,
      total_credits: null,
      target_cgpa: null,
    },
  ];

  const expectedSemesters = [
    {
      id: 'sem-cs-1',
      degree_id: 'deg-cs',
      name: 'Semester 1',
      term: 'Fall 2023',
      sort_order: 1,
      created_at: TS.t1,
    },
    {
      id: 'sem-cs-2',
      degree_id: 'deg-cs',
      name: 'Semester 2',
      term: 'Spring 2024',
      sort_order: 2,
      created_at: TS.t2,
    },
    {
      id: 'sem-ee-1',
      degree_id: 'deg-ee',
      name: 'First Term',
      term: null,
      sort_order: 1,
      created_at: TS.t3,
    },
  ];

  const expectedCourses = [
    {
      id: 'crs-calc',
      semester_id: 'sem-cs-1',
      name: 'Calculus I',
      credit_hours: 3.0,
      grade_letter: null,
      marks_pct: 82.5,
      sort_order: 1,
      created_at: TS.t2,
    },
    {
      id: 'crs-pf',
      semester_id: 'sem-cs-1',
      name: 'Programming Fundamentals',
      credit_hours: 4.0,
      grade_letter: 'A',
      marks_pct: null,
      sort_order: 2,
      created_at: TS.t1,
    },
    {
      id: 'crs-circuits',
      semester_id: 'sem-ee-1',
      name: 'Circuit Analysis',
      credit_hours: 3.5,
      grade_letter: 'B+',
      marks_pct: 78.25,
      sort_order: 3,
      created_at: TS.t3,
    },
    {
      id: 'crs-workshop',
      semester_id: 'sem-ee-1',
      name: 'Workshop',
      credit_hours: 1.0,
      grade_letter: null,
      marks_pct: null,
      sort_order: 4,
      created_at: TS.t4,
    },
  ];

  it('upgrades v1 to v2 preserving every row and column byte-for-byte', () => {
    const db = freshDb();
    buildV1Fixture(db, 1);

    // Sanity: v2 columns do not exist before migration.
    expect(columnNames(db.adapter, 'degrees')).not.toContain('total_credits');
    expect(columnNames(db.adapter, 'degrees')).not.toContain('target_cgpa');

    migrateDatabase(db.adapter);

    expect(db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;')).toEqual({
      user_version: 2,
    });
    expect(db.adapter.getFirstSync<{ foreign_keys: number }>('PRAGMA foreign_keys;')).toEqual({
      foreign_keys: 1,
    });
    expect(columnNames(db.adapter, 'degrees').sort()).toEqual([
      'created_at',
      'id',
      'name',
      'scale_id',
      'target_cgpa',
      'total_credits',
    ]);

    const degrees = db.adapter.getAllSync('SELECT id, name, scale_id, created_at, total_credits, target_cgpa FROM degrees ORDER BY created_at ASC;');
    expect(degrees).toEqual(expectedDegrees);
    const degreesTyped = db.adapter.getAllSync<{ total_credits: unknown; target_cgpa: unknown }>(
      'SELECT total_credits, target_cgpa FROM degrees;',
    );
    expect(degreesTyped).toHaveLength(2);
    expect(degreesTyped.every((d) => d.total_credits === null && d.target_cgpa === null)).toBe(true);

    expect(
      db.adapter.getAllSync(
        'SELECT id, degree_id, name, term, sort_order, created_at FROM semesters ORDER BY created_at ASC;',
      ),
    ).toEqual(expectedSemesters);

    const courses = db.adapter.getAllSync(
      'SELECT id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at FROM courses ORDER BY sort_order ASC;',
    );
    expect(courses).toEqual(expectedCourses);

    const scales = db.adapter.getAllSync(
      'SELECT id, name, university, kind, grades_json, note, created_at FROM custom_scales;',
    );
    const scale = makeCustomScale();
    expect(scales).toEqual([
      {
        id: scale.id,
        name: scale.name,
        university: scale.university,
        kind: scale.kind,
        grades_json: JSON.stringify(scale.grades),
        note: 'stored note',
        created_at: scale.createdAt,
      },
    ]);

    // Existing indexes still present after upgrade.
    expect(indexNames(db.adapter)).toEqual(['idx_courses_semester', 'idx_semesters_degree']);
  });

  it('also upgrades a v1-shaped database still marked user_version = 0', () => {
    const db = freshDb();
    buildV1Fixture(db, 0);

    migrateDatabase(db.adapter);

    expect(db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;')).toEqual({
      user_version: 2,
    });
    expect(db.adapter.getAllSync('SELECT id, name, scale_id, created_at, total_credits, target_cgpa FROM degrees ORDER BY created_at ASC;')).toEqual(
      expectedDegrees,
    );
    expect(
      db.adapter.getAllSync(
        'SELECT id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at FROM courses ORDER BY sort_order ASC;',
      ),
    ).toEqual(expectedCourses);
  });
});

describe('migrateDatabase — future schema versions', () => {
  it('refuses to open a database newer than the latest supported version', () => {
    const db = freshDb();
    db.raw.exec(V1_SCHEMA_SQL);
    db.raw.exec('PRAGMA user_version = 3;');
    db.raw
      .prepare('INSERT INTO degrees (id, name, scale_id, created_at) VALUES (?, ?, ?, ?);')
      .run('d-future', 'Future Degree', 'builtin-hec', TS.t1);

    expect(() => migrateDatabase(db.adapter)).toThrow(
      /Database schema version 3 is newer than supported version 2/,
    );

    // Nothing may be altered or downgraded when refusing a future schema.
    expect(db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;')).toEqual({
      user_version: 3,
    });
    expect(columnNames(db.adapter, 'degrees')).not.toContain('total_credits');
    expect(columnNames(db.adapter, 'degrees')).not.toContain('target_cgpa');
    expect(db.adapter.getAllSync('SELECT id, name, scale_id, created_at FROM degrees;')).toEqual([
      { id: 'd-future', name: 'Future Degree', scale_id: 'builtin-hec', created_at: TS.t1 },
    ]);
  });
});

describe('migrateDatabase — idempotency', () => {
  it('is stable when run twice on an already-v2 database', () => {
    const db = freshDb();
    migrateDatabase(db.adapter);
    db.adapter.runSync(
      'INSERT INTO degrees (id, name, scale_id, total_credits, target_cgpa, created_at) VALUES (?, ?, ?, ?, ?, ?);',
      ['d1', 'Degree', 'builtin-hec', 130, 3.5, TS.t1],
    );

    expect(() => migrateDatabase(db.adapter)).not.toThrow();
    expect(db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;')).toEqual({
      user_version: 2,
    });
    expect(db.adapter.getAllSync('SELECT id, total_credits, target_cgpa FROM degrees;')).toEqual([
      { id: 'd1', total_credits: 130, target_cgpa: 3.5 },
    ]);
    expect(columnNames(db.adapter, 'degrees').filter((c) => c === 'total_credits')).toHaveLength(1);
    expect(columnNames(db.adapter, 'degrees').filter((c) => c === 'target_cgpa')).toHaveLength(1);
  });

  it('recovers when v2 columns exist but user_version is still 1 (failed prior retry)', () => {
    const db = freshDb();
    migrateDatabase(db.adapter);
    db.adapter.runSync(
      'INSERT INTO degrees (id, name, scale_id, total_credits, target_cgpa, created_at) VALUES (?, ?, ?, ?, ?, ?);',
      ['d-retry', 'Retry Degree', 'builtin-hec', 136, 3.8, TS.t1],
    );
    // Simulate a database whose v2 columns were added but whose version bump
    // was lost (e.g. crash between ALTER and PRAGMA in a non-atomic retry).
    db.adapter.execSync('PRAGMA user_version = 1;');

    expect(() => migrateDatabase(db.adapter)).not.toThrow();
    expect(db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;')).toEqual({
      user_version: 2,
    });
    expect(columnNames(db.adapter, 'degrees').sort()).toEqual([
      'created_at',
      'id',
      'name',
      'scale_id',
      'target_cgpa',
      'total_credits',
    ]);
    expect(
      db.adapter.getAllSync('SELECT id, name, total_credits, target_cgpa FROM degrees;'),
    ).toEqual([{ id: 'd-retry', name: 'Retry Degree', total_credits: 136, target_cgpa: 3.8 }]);
  });

  it('recovers from a partial v2 state where only one column was added', () => {
    const db = freshDb();
    db.raw.exec(V1_SCHEMA_SQL);
    db.raw.exec('ALTER TABLE degrees ADD COLUMN total_credits REAL;');
    db.raw.exec('PRAGMA user_version = 1;');
    db.raw
      .prepare('INSERT INTO degrees (id, name, scale_id, total_credits, created_at) VALUES (?, ?, ?, ?, ?);')
      .run('d-partial', 'Partial', 'builtin-hec', 120, TS.t1);

    expect(() => migrateDatabase(db.adapter)).not.toThrow();
    expect(columnNames(db.adapter, 'degrees').sort()).toEqual([
      'created_at',
      'id',
      'name',
      'scale_id',
      'target_cgpa',
      'total_credits',
    ]);
    expect(db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;')).toEqual({
      user_version: 2,
    });
    expect(
      db.adapter.getAllSync('SELECT id, total_credits, target_cgpa FROM degrees;'),
    ).toEqual([{ id: 'd-partial', total_credits: 120, target_cgpa: null }]);
  });
});

describe('migrateDatabase — SDK 54 → SDK 58 upgrade preservation', () => {
  it('leaves a complete SDK 54 v2 database byte-for-byte unchanged on open', () => {
    const db = freshDb();

    // Build the exact on-disk shape an installed SDK 54 build leaves behind:
    // v1 tables plus the two v2 columns, user_version = 2, populated rows.
    db.raw.exec(V1_SCHEMA_SQL);
    db.raw.exec('ALTER TABLE degrees ADD COLUMN total_credits REAL;');
    db.raw.exec('ALTER TABLE degrees ADD COLUMN target_cgpa REAL;');
    db.raw.exec('PRAGMA user_version = 2;');

    db.raw
      .prepare(
        'INSERT INTO degrees (id, name, scale_id, total_credits, target_cgpa, created_at) VALUES (?, ?, ?, ?, ?, ?);',
      )
      .run('deg-1', 'BS Computer Science', 'builtin-hec', 136, 3.75, TS.t1);
    db.raw
      .prepare(
        'INSERT INTO degrees (id, name, scale_id, total_credits, target_cgpa, created_at) VALUES (?, ?, ?, ?, ?, ?);',
      )
      .run('deg-2', 'BSc Electrical Engineering', 'custom-scale-1', null, null, TS.t2);
    db.raw
      .prepare(
        'INSERT INTO semesters (id, degree_id, name, term, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?);',
      )
      .run('sem-1', 'deg-1', 'Semester 1', 'Fall 2025', 1, TS.t1);
    db.raw
      .prepare(
        'INSERT INTO semesters (id, degree_id, name, term, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?);',
      )
      .run('sem-2', 'deg-1', 'Semester 2', 'Spring 2026', 2, TS.t2);
    db.raw
      .prepare(
        'INSERT INTO courses (id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
      )
      .run('crs-1', 'sem-1', 'Programming Fundamentals', 4, 'A', null, 1, TS.t1);
    db.raw
      .prepare(
        'INSERT INTO courses (id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
      )
      .run('crs-2', 'sem-1', 'Calculus I', 3, null, 82.5, 2, TS.t2);
    db.raw
      .prepare(
        'INSERT INTO courses (id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
      )
      .run('crs-3', 'sem-2', 'Discrete Mathematics', 3, 'B+', 78.25, 1, TS.t3);
    const scale = makeCustomScale();
    db.raw
      .prepare(
        'INSERT INTO custom_scales (id, name, university, kind, grades_json, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);',
      )
      .run(
        scale.id,
        scale.name,
        scale.university,
        scale.kind,
        JSON.stringify(scale.grades),
        'stored note',
        scale.createdAt,
      );

    const snapshot = () => ({
      degrees: db.adapter.getAllSync('SELECT * FROM degrees ORDER BY id;'),
      semesters: db.adapter.getAllSync('SELECT * FROM semesters ORDER BY id;'),
      courses: db.adapter.getAllSync('SELECT * FROM courses ORDER BY id;'),
      customScales: db.adapter.getAllSync('SELECT * FROM custom_scales ORDER BY id;'),
      indexes: indexNames(db.adapter),
      userVersion: db.adapter.getFirstSync<{ user_version: number }>('PRAGMA user_version;'),
    });

    const before = snapshot();
    expect(() => migrateDatabase(db.adapter)).not.toThrow();
    expect(snapshot()).toEqual(before);
    expect(db.adapter.getFirstSync<{ foreign_keys: number }>('PRAGMA foreign_keys;')).toEqual({
      foreign_keys: 1,
    });
  });
});
