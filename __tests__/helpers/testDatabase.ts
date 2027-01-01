import { DatabaseSync } from 'node:sqlite';
import type { StatementSync } from 'node:sqlite';
import type { AppDatabase, DbBindValue } from '../../src/lib/database';
import { closeDbForTests } from '../../src/lib/database';
import type { GradingScale } from '../../src/types';

/**
 * Test-only `AppDatabase` adapter backed by Node's built-in `node:sqlite`.
 * Used to exercise migrations and repositories against a real SQLite engine
 * without touching expo-sqlite's native bindings.
 */
export interface TestDatabase {
  /** Adapter passed to `setDbForTests` / `migrateDatabase`. */
  readonly adapter: AppDatabase;
  /** Raw handle for fixture setup and low-level assertions. */
  readonly raw: DatabaseSync;
  /** True while the adapter is inside a `withTransactionSync` block. */
  isInTransaction(): boolean;
  /** True once `closeSync` has been called. */
  isClosed(): boolean;
}

function toPlainRow<T>(row: unknown): T {
  return { ...(row as Record<string, unknown>) } as unknown as T;
}

function normalizeParams(params: readonly DbBindValue[]): DbBindValue[] {
  return params.map((value) => (value === undefined ? null : value));
}

export function createTestDb(): TestDatabase {
  const raw = new DatabaseSync(':memory:');
  let inTransaction = false;
  let closed = false;

  const prepare = (source: string): StatementSync => raw.prepare(source);

  const adapter: AppDatabase = {
    execSync: (source) => {
      raw.exec(source);
    },
    runSync: (source, params = []) => {
      const result = prepare(source).run(...normalizeParams(params));
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    getFirstSync: <T>(source: string, params: readonly DbBindValue[] = []): T | null => {
      const row = prepare(source).get(...normalizeParams(params));
      if (row === undefined) return null;
      return toPlainRow<T>(row);
    },
    getAllSync: <T>(source: string, params: readonly DbBindValue[] = []): T[] => {
      const rows = prepare(source).all(...normalizeParams(params));
      return rows.map((row) => toPlainRow<T>(row));
    },
    withTransactionSync: (task) => {
      if (inTransaction) {
        // Preserve the outer transaction: the outer caller owns commit/rollback.
        task();
        return;
      }
      raw.exec('BEGIN');
      inTransaction = true;
      try {
        task();
        raw.exec('COMMIT');
        inTransaction = false;
      } catch (error) {
        if (raw.isTransaction) {
          try {
            raw.exec('ROLLBACK');
          } catch {
            // Ignore rollback errors; surface the original failure.
          }
        }
        inTransaction = false;
        throw error;
      }
    },
    closeSync: () => {
      if (closed) return;
      closed = true;
      raw.close();
    },
  };

  return {
    adapter,
    raw,
    isInTransaction: () => inTransaction,
    isClosed: () => closed,
  };
}

/**
 * Closes the injected test database (if any). Safe to call from `afterEach`
 * even when an individual test already closed or replaced the instance.
 */
export function closeActiveTestDb(): void {
  try {
    closeDbForTests();
  } catch {
    // The adapter may already be closed by the test itself.
  }
}

/** Fixed timestamps used across fixtures so dumps are deterministic. */
export const TS = {
  t1: '2025-01-01T00:00:00.000Z',
  t2: '2025-01-02T00:00:00.000Z',
  t3: '2025-01-03T00:00:00.000Z',
  t4: '2025-01-04T00:00:00.000Z',
  t5: '2025-01-05T00:00:00.000Z',
  t6: '2025-01-06T00:00:00.000Z',
} as const;

/**
 * Valid custom scale used by repository/restore tests. Bands cover 0-100,
 * letters are unique, grade ids are distinct.
 */
export function makeCustomScale(): GradingScale {
  return {
    id: 'custom-scale-1',
    name: 'Test Scale 4.0',
    university: 'Test University',
    kind: 'absolute',
    isBuiltin: false,
    grades: [
      { id: 'cg-1', letter: 'A', points: 4.0, minPct: 85, maxPct: null },
      { id: 'cg-2', letter: 'B', points: 3.0, minPct: 70, maxPct: 84.99 },
      { id: 'cg-3', letter: 'F', points: 0.0, minPct: 0, maxPct: 69.99 },
    ],
    note: null,
    createdAt: TS.t1,
  };
}
