import type { Course } from '@/types';

/**
 * Pure helpers for the course editor. They pin the P0 data-preservation
 * rule: opening a marks-only course must keep marks mode, and saving must
 * never wipe an existing entry unless the user explicitly switches mode.
 */

export type EntryMode = 'grade' | 'marks';

export interface CourseDraftInput {
  readonly gradeLetter: string | null;
  readonly marksPct: number | null;
}

export interface InitialCourseEntry {
  readonly mode: EntryMode;
  readonly letter: string | null;
  readonly marksText: string;
}

/** Derives the editor's initial state from the course being edited. */
export function initialCourseEntry(existing: Course | CourseDraftInput | null): InitialCourseEntry {
  if (!existing) return { mode: 'grade', letter: null, marksText: '' };
  const hasMarks = existing.marksPct !== null && Number.isFinite(existing.marksPct);
  const hasLetter =
    existing.gradeLetter !== null && existing.gradeLetter.trim().length > 0
      ? existing.gradeLetter
      : null;
  return {
    // Marks win when both are present (the calculator resolves marks first),
    // so editing must keep marks mode rather than silently dropping them.
    mode: hasMarks ? 'marks' : 'grade',
    letter: hasLetter,
    marksText: hasMarks && existing.marksPct !== null ? String(existing.marksPct) : '',
  };
}

export interface CourseFieldValues {
  readonly gradeLetter: string | null;
  readonly marksPct: number | null;
}

/**
 * Builds the grade fields sent to the store.
 * - Without an explicit mode switch, the opposing field is preserved as stored.
 * - Switching modes clears the opposing field (an explicit user choice).
 */
export function resolveCourseFields(args: {
  readonly mode: EntryMode;
  readonly letter: string | null;
  readonly marksValue: number | null;
  readonly existing: CourseDraftInput | null;
  readonly switchedMode: boolean;
}): CourseFieldValues {
  if (args.mode === 'grade') {
    return {
      gradeLetter: args.letter,
      marksPct: args.switchedMode ? null : args.existing?.marksPct ?? null,
    };
  }
  return {
    gradeLetter: args.switchedMode ? null : args.existing?.gradeLetter ?? null,
    marksPct: args.marksValue,
  };
}
