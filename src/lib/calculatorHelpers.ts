/**
 * Shared numeric guard used across calculator modules — single source of
 * truth so every module uses the identical predicate.
 */
export function isFiniteNumberGuard(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

export const isFiniteNumber = isFiniteNumberGuard;

