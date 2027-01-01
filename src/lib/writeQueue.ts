/**
 * Serializes all database writes through a single promise chain so rapid UI
 * edits (fast typing, double taps, bulk restores) can never interleave and
 * cause read-modify-write races. Reads stay unqueued (SQLite is consistent
 * for reads within a single connection).
 *
 * run() NEVER rejects: a failed write is absorbed (and logged) so callers
 * that fire-and-forget (`void repo.x()`) can never produce an unhandled
 * rejection crash. Callers that await get a settled promise either way.
 *
 * The task should return `true` on success. The queue returns the task's
 * boolean so callers can distinguish success from failure. If the task
 * itself throws (or the queue's chain rejects unexpectedly), `false` is
 * returned.
 */
export class WriteQueue {
  private chain: Promise<unknown> = Promise.resolve();

  run(task: () => Promise<boolean>): Promise<boolean> {
    const next = this.chain.then(task, task).catch((error: unknown) => {
      console.error('[PakiGPA] queued write failed:', error);
      return false;
    });
    // Keep the chain alive regardless of individual failures.
    this.chain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }
}

/** Shared app-wide queue. */
export const writeQueue = new WriteQueue();
