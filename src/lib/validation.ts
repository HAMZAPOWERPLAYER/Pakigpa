import { z } from 'zod';
import type { AppError, AppSettings, BackupPayload, Course, Degree, GradingScale, Result, Semester } from '@/types';
import { err, ok } from '@/types';
import { BUILTIN_SCALES } from './builtinScales';

/**
 * Zod schemas validating every boundary: forms, imports, settings.
 * Field-level errors are surfaced to the UI — never Alert-only validation.
 */

const finite = (v: number): boolean => Number.isFinite(v);

export const creditHoursSchema = z
  .number({ invalid_type_error: 'Credit hours must be a number' })
  .gt(0, 'Credit hours must be greater than 0.')
  .max(24, 'Credit hours above 24 per course are not supported')
  .refine(finite, 'Credit hours must be a real number');

export const marksPctSchema = z
  .number({ invalid_type_error: 'Marks must be a number' })
  .min(0, 'Enter a value between 0 and 100.')
  .max(100, 'Enter a value between 0 and 100.')
  .refine(finite, 'Marks must be a real number');

export const courseInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Give this course a name.')
    .max(120, 'Course name is too long (max 120 characters)'),
  creditHours: creditHoursSchema,
  gradeLetter: z.string().trim().max(8, 'Grade is too long').nullable(),
  marksPct: marksPctSchema.nullable(),
});

export const semesterInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Semester name is required')
    .max(60, 'Semester name is too long (max 60 characters)'),
  term: z.string().trim().max(40, 'Term is too long (max 40 characters)').nullable(),
});

export const degreeInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Program name is required')
    .max(80, 'Program name is too long (max 80 characters)'),
});

const gradeFields = {
  letter: z
    .string()
    .trim()
    .min(1, 'Letter is required')
    .max(8, 'Letter is too long'),
  points: z
    .number({ invalid_type_error: 'Points must be a number' })
    .min(0, 'Points cannot be negative')
    .max(5, 'Grade points above 5.0 are not supported')
    .refine(finite, 'Points must be a real number'),
  minPct: z.number().min(0).max(100).refine(finite).nullable(),
  maxPct: z.number().min(0).max(100).refine(finite).nullable(),
};

type BandLike = { readonly minPct: number | null; readonly maxPct: number | null };

const bandBoundsValid = (g: BandLike): boolean =>
  g.minPct === null || g.maxPct === null || g.minPct <= g.maxPct;

/**
 * Shared band coverage validation (used by the scale builder and backup
 * restore): bands must be used on all grades or none, and cover 0-100 with
 * no overlaps or gaps. Allows .99-style adjacent bands and integer steps.
 */
export function bandCoverageError(
  grades: readonly (BandLike & { readonly letter: string })[],
): string | null {
  const banded = grades.filter((g) => g.minPct !== null || g.maxPct !== null);
  if (banded.length === 0) return null;
  if (banded.length !== grades.length) {
    return 'Use percentage bands on all grades, or on none — mixed tables are ambiguous.';
  }
  if (!grades.every((g) => g.minPct !== null)) {
    return 'Every grade band needs a minimum percentage.';
  }
  const sorted = [...grades].sort((a, b) => (a.minPct ?? 0) - (b.minPct ?? 0));
  const EPS = 0.02;
  let cursor = 0;
  for (const g of sorted) {
    const min = g.minPct ?? 0;
    if (min < cursor - EPS) return 'Percentage bands must not overlap.';
    if (min > cursor + EPS) return 'Percentage bands must cover 0-100 without gaps.';
    cursor = (g.maxPct ?? 100) + 0.01;
  }
  if (cursor < 100 - EPS) return 'Percentage bands must cover 0-100 without gaps.';
  return null;
}

type GradeLike = BandLike & { readonly letter: string };

/**
 * Shared grade-table integrity checks (duplicate letters, band bounds,
 * full 0-100 coverage without gaps/overlaps). Used by the builder, stored
 * custom-scale records and backup validation so all three agree.
 */
export function gradeTableError(grades: readonly GradeLike[]): string | null {
  const seen = new Set<string>();
  for (const g of grades) {
    const key = g.letter.trim().toUpperCase();
    if (seen.has(key)) return 'Duplicate grade letters are not allowed';
    seen.add(key);
  }
  if (!grades.every((g) => bandBoundsValid(g))) return 'Lower bound must be ≤ upper bound';
  return bandCoverageError(grades);
}

export const scaleGradeSchema = z
  .object(gradeFields)
  .refine(bandBoundsValid, 'Lower bound must be ≤ upper bound');

/** Stored grades_json shape (includes per-entry ids assigned by the builder). */
export const storedScaleGradesSchema = z
  .array(
    z
      .object({
        id: z.string().min(1),
        ...gradeFields,
      })
      .refine(bandBoundsValid, 'Lower bound must be ≤ upper bound'),
  )
  .min(2, 'A scale needs at least two grades')
  .max(20, 'A scale cannot have more than 20 grades')
  .superRefine((grades, ctx) => {
    const ids = new Set(grades.map((g) => g.id));
    if (ids.size !== grades.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate grade ids are not allowed', path: [] });
    }
    const error = gradeTableError(grades);
    if (error !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: error, path: [] });
    }
  });

export const customScaleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Scale name is required')
      .max(60, 'Scale name is too long (max 60 characters)'),
    university: z.string().trim().max(80).nullable(),
    kind: z.enum(['absolute', 'relative', 'percentage']),
    grades: z
      .array(scaleGradeSchema)
      .min(2, 'A scale needs at least two grades')
      .max(20, 'A scale cannot have more than 20 grades'),
  })
  .superRefine((s, ctx) => {
    const error = gradeTableError(s.grades);
    if (error !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: error, path: ['grades'] });
    }
  });

export const settingsSchema = z.object({
  onboardingDone: z.boolean(),
  themePreference: z.enum(['system', 'light', 'dark']),
  activeDegreeId: z.string().nullable(),
  hapticsEnabled: z.boolean(),
  legalAcknowledged: z.boolean(),
  /** Optional for restore: pre-v1.1 backups do not carry it (normalized on import). */
  lastBackupAt: z.string().nullable().optional(),
});

const backupGradeSchema = z
  .object({
    id: z.string().min(1),
    ...gradeFields,
  })
  .refine(bandBoundsValid, 'Lower bound must be ≤ upper bound');

const backupCustomScaleSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1).max(120),
    university: z.string().max(160).nullable(),
    kind: z.enum(['absolute', 'relative', 'percentage']),
    isBuiltin: z.boolean(),
    grades: z
      .array(backupGradeSchema)
      .min(2, 'A scale needs at least two grades')
      .max(20, 'A scale cannot have more than 20 grades'),
    note: z.string().max(400).nullable(),
    createdAt: z.string(),
  })
  .superRefine((s, ctx) => {
    if (s.isBuiltin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Built-in scales cannot be stored as custom scales',
        path: ['isBuiltin'],
      });
    }
    const ids = new Set(s.grades.map((g) => g.id));
    if (ids.size !== s.grades.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate grade ids are not allowed', path: ['grades'] });
    }
    const error = gradeTableError(s.grades);
    if (error !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: error, path: ['grades'] });
    }
  });

const backupDataShape = {
  degrees: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1).max(120),
      scaleId: z.string().min(1),
      totalCredits: z.number().min(0).max(500).nullable().optional(),
      // Custom scales may use up to 5.0 points.
      targetCgpa: z.number().min(0).max(5).nullable().optional(),
      createdAt: z.string(),
    }),
  ),
  semesters: z.array(
    z.object({
      id: z.string().min(1),
      degreeId: z.string().min(1),
      name: z.string().min(1).max(120),
      term: z.string().max(80).nullable(),
      sortOrder: z.number().int().min(0),
      createdAt: z.string(),
    }),
  ),
  courses: z.array(
    z.object({
      id: z.string().min(1),
      semesterId: z.string().min(1),
      name: z.string().min(1).max(200),
      creditHours: z.number().gt(0, 'Credit hours must be greater than 0.').max(24),
      gradeLetter: z.string().max(8).nullable(),
      marksPct: z.number().min(0).max(100).nullable(),
      // Optional for legacy backups exported before course ordering was saved.
      sortOrder: z.number().int().min(0).optional(),
      createdAt: z.string(),
    }),
  ),
  customScales: z.array(backupCustomScaleSchema),
};

type BackupDataInput = {
  degrees: z.infer<typeof backupDataShape.degrees>;
  semesters: z.infer<typeof backupDataShape.semesters>;
  courses: z.infer<typeof backupDataShape.courses>;
  customScales: z.infer<typeof backupDataShape.customScales>;
};

function validateBackupDataIntegrity(p: BackupDataInput, ctx: z.RefinementCtx): void {
  const duplicateIds = (
    items: readonly { readonly id: string }[],
    table: string,
    path: readonly (string | number)[],
  ): void => {
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate ${table} id: ${item.id}`,
          path: [...path, index, 'id'],
        });
      }
      seen.add(item.id);
    });
  };

  duplicateIds(p.degrees, 'degree', ['degrees']);
  duplicateIds(p.semesters, 'semester', ['semesters']);
  duplicateIds(p.courses, 'course', ['courses']);
  duplicateIds(p.customScales, 'scale', ['customScales']);

  const builtinById = new Map(BUILTIN_SCALES.map((s) => [s.id, s]));
  const customById = new Map(p.customScales.map((s) => [s.id, s]));

  p.customScales.forEach((s, index) => {
    if (builtinById.has(s.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Custom scale id conflicts with built-in scale: ${s.id}`,
        path: ['customScales', index, 'id'],
      });
    }
  });

  const degreeIds = new Set(p.degrees.map((d) => d.id));
  p.semesters.forEach((s, index) => {
    if (!degreeIds.has(s.degreeId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Semester references missing degree: ${s.degreeId}`,
        path: ['semesters', index, 'degreeId'],
      });
    }
  });

  const semesterIds = new Set(p.semesters.map((s) => s.id));
  p.courses.forEach((c, index) => {
    if (!semesterIds.has(c.semesterId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Course references missing semester: ${c.semesterId}`,
        path: ['courses', index, 'semesterId'],
      });
    }
  });

  p.degrees.forEach((d, index) => {
    const scale = builtinById.get(d.scaleId) ?? customById.get(d.scaleId);
    if (!scale) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Degree references unknown grading scale: ${d.scaleId}`,
        path: ['degrees', index, 'scaleId'],
      });
      return;
    }
    if (d.targetCgpa !== null && d.targetCgpa !== undefined) {
      const maxPoints = Math.max(0, ...scale.grades.map((g) => g.points));
      if (d.targetCgpa > maxPoints) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Target CGPA ${d.targetCgpa} exceeds scale maximum ${maxPoints}`,
          path: ['degrees', index, 'targetCgpa'],
        });
      }
    }
  });
}

/**
 * Data-only dump validation used by the repository before a destructive
 * restore (no settings/envelope). Same integrity rules as backupPayloadSchema.
 */
export const backupDumpSchema = z
  .object(backupDataShape)
  .superRefine(validateBackupDataIntegrity);

/** Restored backups are validated against this before touching storage. */
export const backupPayloadSchema = z
  .object({
    app: z.literal('PakiGPA'),
    schemaVersion: z.literal(1),
    exportedAt: z.string(),
    ...backupDataShape,
    settings: settingsSchema,
  })
  .superRefine(validateBackupDataIntegrity);

export type BackupPayloadInput = z.infer<typeof backupPayloadSchema>;
export type CourseInput = z.infer<typeof courseInputSchema>;
export type SemesterInput = z.infer<typeof semesterInputSchema>;
export type DegreeInput = z.infer<typeof degreeInputSchema>;
export type CustomScaleInput = z.infer<typeof customScaleSchema>;

type OrderableCourse = { readonly semesterId: string; readonly sortOrder?: number | undefined };

/**
 * Deterministically normalizes per-semester course ordering. Present, unique
 * sortOrder values (across the whole semester) are preserved verbatim;
 * missing or duplicate values are renumbered by original order.
 */
export function orderCourses<T extends OrderableCourse>(
  courses: readonly T[],
): (T & { readonly sortOrder: number })[] {
  const bySemester = new Map<string, { course: T; index: number }[]>();
  courses.forEach((course, index) => {
    const list = bySemester.get(course.semesterId) ?? [];
    list.push({ course, index });
    bySemester.set(course.semesterId, list);
  });

  const out: (T & { readonly sortOrder: number })[] = [];
  for (const group of bySemester.values()) {
    const allOrdered = group.every(({ course }) => typeof course.sortOrder === 'number');
    const uniqueOrders = allOrdered && new Set(group.map(({ course }) => course.sortOrder)).size === group.length;
    if (uniqueOrders) {
      for (const { course } of group) {
        if (typeof course.sortOrder === 'number') {
          out.push({ ...course, sortOrder: course.sortOrder });
        }
      }
      continue;
    }
    const sorted = [...group].sort((a, b) => {
      const ao = a.course.sortOrder;
      const bo = b.course.sortOrder;
      if (ao !== undefined && bo !== undefined) return ao - bo || a.index - b.index;
      if (ao !== undefined) return -1;
      if (bo !== undefined) return 1;
      return a.index - b.index;
    });
    sorted.forEach(({ course }, order) => {
      out.push({ ...course, sortOrder: order + 1 });
    });
  }
  return out;
}

/**
 * Normalizes a schema-valid backup (including legacy v1 files) into the
 * strict in-memory shape: fills pre-v1.1 degree/settings fields, repairs
 * stale active-degree pointers, and deterministically assigns per-semester
 * course order when legacy backups lack sortOrder or carry duplicates.
 * Present, unique course sortOrder values are preserved verbatim.
 */
export function normalizeBackupPayload(parsed: BackupPayloadInput): BackupPayload {
  const degrees: Degree[] = parsed.degrees.map((d) => ({
    id: d.id,
    name: d.name,
    scaleId: d.scaleId,
    totalCredits: d.totalCredits ?? null,
    targetCgpa: d.targetCgpa ?? null,
    createdAt: d.createdAt,
  }));

  const semesters: Semester[] = parsed.semesters.map((s) => ({
    id: s.id,
    degreeId: s.degreeId,
    name: s.name,
    term: s.term,
    sortOrder: s.sortOrder,
    createdAt: s.createdAt,
  }));

  const courses: Course[] = orderCourses(parsed.courses);

  const customScales: GradingScale[] = parsed.customScales.map((s) => ({
    id: s.id,
    name: s.name,
    university: s.university,
    kind: s.kind,
    isBuiltin: s.isBuiltin,
    grades: s.grades.map((g) => ({
      id: g.id,
      letter: g.letter,
      points: g.points,
      minPct: g.minPct,
      maxPct: g.maxPct,
    })),
    note: s.note,
    createdAt: s.createdAt,
  }));

  const degreeIds = new Set(degrees.map((d) => d.id));
  const incomingActive = parsed.settings.activeDegreeId;
  const activeDegreeId =
    incomingActive !== null && degreeIds.has(incomingActive)
      ? incomingActive
      : degrees[0]?.id ?? null;

  const settings: AppSettings = {
    onboardingDone: parsed.settings.onboardingDone,
    themePreference: parsed.settings.themePreference,
    activeDegreeId,
    hapticsEnabled: parsed.settings.hapticsEnabled,
    legalAcknowledged: parsed.settings.legalAcknowledged,
    lastBackupAt: parsed.settings.lastBackupAt ?? null,
  };

  return {
    app: 'PakiGPA',
    schemaVersion: 1,
    exportedAt: parsed.exportedAt,
    degrees,
    semesters,
    courses,
    customScales,
    settings,
  };
}

/* ------------------------------------------------------------------ */
/* Free-text numeric parsing                                           */
/* ------------------------------------------------------------------ */

/**
 * Parses user-typed numeric text. Accepts "3", "3.5", "3,5" (decimal comma).
 * Returns null for anything non-numeric — callers then show inline errors.
 */
export function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(/,/g, '.');
  if (cleaned.length === 0) return null;
  if (!/^-?\d*\.?\d*$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Parses credit hours typed as text and validates against the schema. */
export function parseCreditHours(text: string): Result<number> {
  const n = parseNumber(text);
  if (n === null) return err({ code: 'invalid-input', message: 'Enter a number', fieldErrors: { creditHours: 'Enter a valid number' } });
  const parsed = creditHoursSchema.safeParse(n);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Invalid credit hours';
    return err({ code: 'invalid-input', message: msg, fieldErrors: { creditHours: msg } });
  }
  // Round to 2dp so storage never sees float dust like 3.0000000004.
  return ok(Math.round(n * 100) / 100);
}

/** Parses marks typed as text and validates 0..100. */
export function parseMarksPct(text: string): Result<number> {
  const n = parseNumber(text);
  if (n === null) return err({ code: 'invalid-input', message: 'Enter a number', fieldErrors: { marksPct: 'Enter a valid number' } });
  const parsed = marksPctSchema.safeParse(n);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Invalid marks';
    return err({ code: 'invalid-input', message: msg, fieldErrors: { marksPct: msg } });
  }
  return ok(Math.round(n * 100) / 100);
}

/** Flattens a Zod failure into field errors for inline form display. */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

export function invalidInput(message: string, fieldErrors: Record<string, string>): AppError {
  return { code: 'invalid-input', message, fieldErrors };
}
