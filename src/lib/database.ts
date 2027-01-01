import * as SQLite from 'expo-sqlite';

/**
 * SQLite access: single connection, pragma-hardened, version-tracked
 * migrations. Only repositories import this module — never screens.
 */

const DB_NAME = 'pakigpa.db';

/** Minimal synchronous database surface used by repositories/migrations. */
export type DbBindValue = string | number | null;

export interface AppDatabase {
  execSync(source: string): void;
  runSync(source: string, params?: readonly DbBindValue[]): { changes: number; lastInsertRowId: number };
  getFirstSync<T>(source: string, params?: readonly DbBindValue[]): T | null;
  getAllSync<T>(source: string, params?: readonly DbBindValue[]): T[];
  withTransactionSync(task: () => void): void;
  closeSync(): void;
}

function wrapExpoDatabase(db: SQLite.SQLiteDatabase): AppDatabase {
  return {
    execSync: (source) => db.execSync(source),
    runSync: (source, params = []) => {
      const result = db.runSync(source, [...params]);
      return { changes: result.changes, lastInsertRowId: result.lastInsertRowId };
    },
    getFirstSync: <T>(source: string, params: readonly DbBindValue[] = []) =>
      db.getFirstSync<T>(source, [...params]),
    getAllSync: <T>(source: string, params: readonly DbBindValue[] = []) =>
      db.getAllSync<T>(source, [...params]),
    withTransactionSync: (task) => db.withTransactionSync(task),
    closeSync: () => db.closeSync(),
  };
}

let instance: AppDatabase | null = null;

type Migration = { readonly version: number; readonly up: (db: AppDatabase) => void };

const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    up: (db) => {
      db.execSync(`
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
      `);
    },
  },
  {
    version: 2,
    up: (db) => {
      // Idempotent: a retry of v2 (e.g., after a failed prior attempt) must
      // not throw "duplicate column" and brick the app.
      const existing = new Set(
        (db.getAllSync<{ name: string }>('PRAGMA table_info(degrees);')).map((c) => c.name),
      );
      if (!existing.has('total_credits')) {
        db.execSync('ALTER TABLE degrees ADD COLUMN total_credits REAL;');
      }
      if (!existing.has('target_cgpa')) {
        db.execSync('ALTER TABLE degrees ADD COLUMN target_cgpa REAL;');
      }
    },
  },
];

export function migrateDatabase(db: AppDatabase): void {
  db.execSync('PRAGMA foreign_keys = ON;');
  const versionRow = db.getFirstSync<{ user_version: number }>('PRAGMA user_version;');
  const current = versionRow?.user_version ?? 0;
  const latest = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;

  // A newer database belongs to a newer app build. Refuse to open it rather
  // than running older migrations or writing a downgraded user_version, which
  // could corrupt data written by that newer version (e.g. future SDK work).
  if (current > latest) {
    throw new Error(
      `Database schema version ${current} is newer than supported version ${latest}. Update the app before opening this data.`,
    );
  }

  for (const migration of MIGRATIONS) {
    if (migration.version > current) {
      db.withTransactionSync(() => {
        migration.up(db);
        db.execSync(`PRAGMA user_version = ${migration.version};`);
      });
    }
  }
}

export function getDb(): AppDatabase {
  if (instance) return instance;
  const db = wrapExpoDatabase(SQLite.openDatabaseSync(DB_NAME));
  try {
    migrateDatabase(db);
  } catch (error) {
    try {
      db.closeSync();
    } catch {
      // ignore close errors while propagating the migration failure
    }
    throw error;
  }
  instance = db;
  return db;
}

/**
 * Test seam: inject a Node-backed (or memory) database implementation and
 * run migrations against it. Never used by production screens.
 */
export function setDbForTests(db: AppDatabase): void {
  if (instance) {
    try {
      instance.closeSync();
    } catch {
      // ignore close errors from a previously injected test database
    }
    instance = null;
  }
  migrateDatabase(db);
  instance = db;
}

/** Test hook / destructive reset. */
export function closeDbForTests(): void {
  if (instance) {
    instance.closeSync();
    instance = null;
  }
}
