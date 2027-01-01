/**
 * PakiGPA — domain types.
 * Zero `any`, zero suppression comments. All persisted shapes are validated
 * at the boundary by Zod schemas in `lib/validation.ts`.
 */

/** Opaque-ish identifier (UUID v4 produced by lib/id.ts). */
export type ID = string;

/** ISO-8601 timestamp string. */
export type ISODate = string;

/** How a scale maps performance to grade points. */
export type ScaleKind = 'absolute' | 'relative' | 'percentage';

/**
 * One letter grade and its interpretation.
 * `minPct`/`maxPct` define the inclusive percentage band used when the user
 * enters raw marks instead of a letter. `maxPct === null` means "no upper
 * bound" (the top band). Points > 0 are passing grades.
 */
export interface GradeEntry {
  readonly id: ID;
  readonly letter: string;
  readonly points: number;
  readonly minPct: number | null;
  readonly maxPct: number | null;
}

/** A complete grading scale (built-in or user-created). */
export interface GradingScale {
  readonly id: ID;
  readonly name: string;
  readonly university: string | null;
  readonly kind: ScaleKind;
  readonly isBuiltin: boolean;
  /** Ordered from highest grade to lowest. */
  readonly grades: readonly GradeEntry[];
  readonly note: string | null;
  readonly createdAt: ISODate;
}

export interface Degree {
  readonly id: ID;
  readonly name: string;
  /** Which grading scale this degree is evaluated against. */
  readonly scaleId: ID;
  /** Total credit hours of the full program (user-set, for progress bar). */
  readonly totalCredits: number | null;
  /** Target CGPA (Dean's list / scholarship goal). */
  readonly targetCgpa: number | null;
  readonly createdAt: ISODate;
}

export interface Semester {
  readonly id: ID;
  readonly degreeId: ID;
  readonly name: string;
  /** Optional free-text term, e.g. "Fall 2025". */
  readonly term: string | null;
  /** Sort order within the degree (lower = earlier). */
  readonly sortOrder: number;
  readonly createdAt: ISODate;
}

export interface Course {
  readonly id: ID;
  readonly semesterId: ID;
  readonly name: string;
  /** Credit hours; always >= 0.25. */
  readonly creditHours: number;
  /** Letter grade as typed by the user (matched against the scale). */
  readonly gradeLetter: string | null;
  /** Raw marks percentage, used when the user prefers marks entry. */
  readonly marksPct: number | null;
  /** Sort order within the semester (lower = earlier). */
  readonly sortOrder: number;
  readonly createdAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Settings (AsyncStorage-backed)                                      */
/* ------------------------------------------------------------------ */

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppSettings {
  readonly onboardingDone: boolean;
  readonly themePreference: ThemePreference;
  readonly activeDegreeId: ID | null;
  readonly hapticsEnabled: boolean;
  readonly legalAcknowledged: boolean;
  /** ISO timestamp of the last successful backup share (null = never). */
  readonly lastBackupAt: string | null;
}

export const DEFAULT_SETTINGS: AppSettings = {
  onboardingDone: false,
  themePreference: 'system',
  activeDegreeId: null,
  hapticsEnabled: true,
  legalAcknowledged: false,
  lastBackupAt: null,
};

/* ------------------------------------------------------------------ */
/* Calculator results                                                  */
/* ------------------------------------------------------------------ */

/** Per-course resolution result used for display + debugging. */
export interface CourseResolution {
  readonly course: Course;
  readonly points: number | null;
  readonly matchedLetter: string | null;
  /** True when the grade could not be resolved against the scale. */
  readonly unresolved: boolean;
}

export interface SemesterSummary {
  readonly semester: Semester;
  readonly courses: readonly CourseResolution[];
  readonly credits: number;
  /** null when no gradable credits exist (never NaN). */
  readonly gpa: number | null;
  /** Courses with a grade entered that does not resolve on the active scale. */
  readonly unresolvedCount: number;
}

export interface CumulativeSummary {
  readonly degrees: readonly SemesterSummary[];
  readonly totalCredits: number;
  readonly gpa: number | null;
}

/* ------------------------------------------------------------------ */
/* Result type — errors as values, no thrown control flow at the edge  */
/* ------------------------------------------------------------------ */

export type AppErrorCode =
  | 'not-found'
  | 'invalid-input'
  | 'conflict'
  | 'storage'
  | 'cancelled';

export interface AppError {
  readonly code: AppErrorCode;
  readonly message: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

export type Result<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly error: AppError };

export const ok = <T>(data: T): Result<T> => ({ success: true, data });
export const err = (error: AppError): Result<never> => ({ success: false, error });

/* ------------------------------------------------------------------ */
/* Backup envelope                                                     */
/* ------------------------------------------------------------------ */

export interface BackupPayload {
  readonly app: 'PakiGPA';
  readonly schemaVersion: 1;
  readonly exportedAt: ISODate;
  readonly degrees: readonly Degree[];
  readonly semesters: readonly Semester[];
  readonly courses: readonly Course[];
  readonly customScales: readonly GradingScale[];
  readonly settings: AppSettings;
}
