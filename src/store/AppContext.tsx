import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppError,
  AppSettings,
  BackupPayload,
  Course,
  Degree,
  GradingScale,
  Result,
  Semester,
  SemesterSummary,
} from '@/types';
import type { CourseInput, CustomScaleInput, DegreeInput, SemesterInput } from '@/lib/validation';
import { DEFAULT_SETTINGS, err, ok } from '@/types';
import { computeCumulative, computeSemesterSummary } from '@/lib/calculator';
import { BUILTIN_SCALES, DEFAULT_SCALE_ID, getBuiltinScale } from '@/lib/builtinScales';
import * as repos from '@/lib/repositories';
import {
  clearSafetyBackup,
  clearSettings,
  hasSafetyBackup as storedHasSafetyBackup,
  loadSafetyBackup,
  loadSettings,
  saveSafetyBackup,
  saveSettings,
} from '@/lib/settingsStore';
import {
  backupPayloadSchema,
  courseInputSchema,
  customScaleSchema,
  degreeInputSchema,
  invalidInput,
  normalizeBackupPayload,
  semesterInputSchema,
  settingsSchema,
  zodFieldErrors,
} from '@/lib/validation';
import { newId } from '@/lib/id';
import { setHapticsEnabled } from '@/lib/haptics';

/**
 * Global app store (React Context per spec). Screens consume `useApp()`.
 * Every mutation persists through the repository write-queue and then
 * reloads the snapshot so UI state always mirrors storage.
 *
 * Failure contract: every mutation returns a `Result` (or `RestoreSummary`
 * wrapped in one). Callers must never show success UI unless `success` is
 * true, and settings are persisted (and awaited) outside React state
 * updaters so failures can be surfaced honestly.
 */

export interface RestoreSummary {
  readonly degrees: number;
  readonly semesters: number;
  readonly courses: number;
  readonly customScales: number;
  /** False when the data restored but the settings blob could not be written. */
  readonly settingsPersisted: boolean;
}

export interface AppStore {
  ready: boolean;
  settings: AppSettings;
  degrees: readonly Degree[];
  semesters: readonly Semester[];
  courses: readonly Course[];
  customScales: readonly GradingScale[];
  activeDegree: Degree | null;
  activeScale: GradingScale;
  semesterSummaries: readonly SemesterSummary[];
  cumulative: ReturnType<typeof computeCumulative>;

  resolveScale: (scaleId: string) => GradingScale;
  allScales: readonly GradingScale[];

  setSettings: (patch: Partial<AppSettings>) => Promise<Result<AppSettings>>;
  completeOnboarding: (
    degreeName: string | null,
    scaleId: string,
    acknowledged: boolean,
  ) => Promise<Result<void>>;

  addDegree: (input: DegreeInput, scaleId: string) => Promise<Result<Degree>>;
  renameDegree: (id: string, name: string) => Promise<Result<void>>;
  deleteDegree: (id: string) => Promise<Result<void>>;
  setDegreeScale: (degreeId: string, scaleId: string) => Promise<Result<void>>;

  addSemester: (degreeId: string, input: SemesterInput) => Promise<Result<Semester>>;
  editSemester: (id: string, input: SemesterInput) => Promise<Result<void>>;
  removeSemester: (id: string) => Promise<Result<void>>;
  moveSemester: (id: string, newPosition: number) => Promise<Result<void>>;
  cloneSemester: (id: string) => Promise<Result<void>>;

  addCourse: (semesterId: string, input: CourseInput) => Promise<Result<Course>>;
  editCourse: (id: string, input: CourseInput) => Promise<Result<void>>;
  removeCourse: (id: string) => Promise<Result<void>>;

  saveCustomScale: (input: CustomScaleInput, id?: string) => Promise<Result<GradingScale>>;
  removeCustomScale: (id: string) => Promise<Result<void>>;

  buildBackup: () => BackupPayload;
  applyBackup: (payload: BackupPayload) => Promise<Result<RestoreSummary>>;
  restoreSafetyBackup: () => Promise<Result<RestoreSummary>>;
  hasSafetyBackup: () => Promise<boolean>;
  clearAllData: () => Promise<Result<void>>;
}

const AppContext = createContext<AppStore | null>(null);

function fallbackScale(): GradingScale {
  const hec = getBuiltinScale(DEFAULT_SCALE_ID);
  if (hec) return hec;
  return BUILTIN_SCALES[0] as GradingScale;
}

const storageFailure = (message: string): Result<never> =>
  err({ code: 'storage', message } satisfies AppError);

const notFoundFailure = (message: string): Result<never> =>
  err({ code: 'not-found', message } satisfies AppError);

const invalidFailure = (message: string, fieldErrors?: Record<string, string>): Result<never> =>
  err(
    fieldErrors
      ? invalidInput(message, fieldErrors)
      : ({ code: 'invalid-input', message } satisfies AppError),
  );

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettingsState] = useState<AppSettings>(DEFAULT_SETTINGS);
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);
  const [degrees, setDegrees] = useState<readonly Degree[]>([]);
  const [semesters, setSemesters] = useState<readonly Semester[]>([]);
  const [courses, setCourses] = useState<readonly Course[]>([]);
  const [customScales, setCustomScales] = useState<readonly GradingScale[]>([]);

  const reload = useCallback((): void => {
    setDegrees(repos.getAllDegrees());
    setSemesters(repos.getAllSemesters());
    setCourses(repos.getAllCourses());
    setCustomScales(repos.getAllCustomScales());
  }, []);

  /** Applies an already-persisted settings snapshot to memory. */
  const applySettings = useCallback((next: AppSettings): void => {
    settingsRef.current = next;
    setSettingsState(next);
    setHapticsEnabled(next.hapticsEnabled);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await loadSettings();
      if (cancelled) return;
      applySettings(loaded);
      reload();
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [applySettings, reload]);

  /**
   * Validates, persists, and only then applies settings. Never runs inside
   * a React state updater; callers receive a real success/failure result.
   */
  const commitSettings = useCallback(
    async (next: AppSettings): Promise<Result<AppSettings>> => {
      const parsed = settingsSchema.safeParse(next);
      if (!parsed.success) {
        return invalidFailure('Invalid settings.', zodFieldErrors(parsed.error));
      }
      const normalized: AppSettings = { ...parsed.data, lastBackupAt: parsed.data.lastBackupAt ?? null };
      const saved = await saveSettings(normalized);
      if (!saved) {
        return storageFailure('Could not save settings to this device. Try again.');
      }
      applySettings(normalized);
      return ok(normalized);
    },
    [applySettings],
  );

  const setSettings = useCallback(
    async (patch: Partial<AppSettings>): Promise<Result<AppSettings>> =>
      commitSettings({ ...settingsRef.current, ...patch }),
    [commitSettings],
  );

  const allScales = useMemo<readonly GradingScale[]>(
    () => [...BUILTIN_SCALES, ...customScales],
    [customScales],
  );

  const resolveScale = useCallback(
    (scaleId: string): GradingScale =>
      allScales.find((s) => s.id === scaleId) ?? fallbackScale(),
    [allScales],
  );

  const activeDegree = useMemo(
    () => degrees.find((d) => d.id === settings.activeDegreeId) ?? degrees[0] ?? null,
    [degrees, settings.activeDegreeId],
  );

  const activeScale = useMemo(
    () => resolveScale(activeDegree?.scaleId ?? DEFAULT_SCALE_ID),
    [activeDegree, resolveScale],
  );

  const semesterSummaries = useMemo(() => {
    if (!activeDegree) return [];
    const list = semesters
      .filter((s) => s.degreeId === activeDegree.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return list.map((semester) =>
      computeSemesterSummary(
        semester,
        courses.filter((c) => c.semesterId === semester.id),
        activeScale,
      ),
    );
  }, [activeDegree, semesters, courses, activeScale]);

  const cumulative = useMemo(() => computeCumulative(semesterSummaries), [semesterSummaries]);

  const completeOnboarding = useCallback(
    async (
      degreeName: string | null,
      scaleId: string,
      acknowledged: boolean,
    ): Promise<Result<void>> => {
      if (!allScales.some((s) => s.id === scaleId)) {
        return invalidFailure('Choose a grading scale from the list.');
      }
      const rawName = degreeName && degreeName.trim().length > 0 ? degreeName.trim() : 'My Degree';
      const parsedName = degreeInputSchema.safeParse({ name: rawName });
      if (!parsedName.success) {
        return invalidFailure('Fix the highlighted fields.', zodFieldErrors(parsedName.error));
      }
      const degree: Degree = {
        id: newId(),
        name: parsedName.data.name,
        scaleId,
        totalCredits: null,
        targetCgpa: null,
        createdAt: new Date().toISOString(),
      };
      const inserted = await repos.insertDegree(degree);
      if (!inserted) {
        return storageFailure('Could not create your program. Try again.');
      }
      const prev = settingsRef.current;
      const next: AppSettings = {
        ...prev,
        onboardingDone: true,
        activeDegreeId: degree.id,
        // Skip never counts as legal acknowledgment.
        legalAcknowledged: prev.legalAcknowledged || acknowledged,
        lastBackupAt: prev.lastBackupAt ?? null,
      };
      const committed = await commitSettings(next);
      if (!committed.success) {
        // Roll back the new degree so retrying onboarding cannot duplicate it.
        await repos.deleteDegreeCascade(degree.id);
        reload();
        return committed;
      }
      reload();
      return ok(undefined);
    },
    [allScales, commitSettings, reload],
  );

  const addDegree = useCallback(
    async (input: DegreeInput, scaleId: string): Promise<Result<Degree>> => {
      const parsed = degreeInputSchema.safeParse(input);
      if (!parsed.success) {
        return invalidFailure('Fix the highlighted fields.', zodFieldErrors(parsed.error));
      }
      if (!allScales.some((s) => s.id === scaleId)) {
        return invalidFailure('Choose a grading scale from the list.');
      }
      const degree: Degree = {
        id: newId(),
        name: parsed.data.name,
        scaleId,
        totalCredits: null,
        targetCgpa: null,
        createdAt: new Date().toISOString(),
      };
      const inserted = await repos.insertDegree(degree);
      if (!inserted) {
        return storageFailure('Could not save the program. Try again.');
      }
      if (degrees.length === 0) {
        const updated = await commitSettings({ ...settingsRef.current, activeDegreeId: degree.id });
        if (!updated.success) {
          // The degree exists; active-program fallback still selects it.
          console.warn('[PakiGPA] could not persist active degree:', updated.error.message);
        }
      }
      reload();
      return ok(degree);
    },
    [allScales, commitSettings, degrees.length, reload],
  );

  const renameDegree = useCallback(
    async (id: string, name: string): Promise<Result<void>> => {
      const parsed = degreeInputSchema.safeParse({ name });
      if (!parsed.success) {
        return invalidFailure('Fix the highlighted fields.', zodFieldErrors(parsed.error));
      }
      const updated = await repos.updateDegree(id, { name: parsed.data.name });
      if (!updated) {
        return storageFailure('Could not rename the program. It may have been deleted.');
      }
      reload();
      return ok(undefined);
    },
    [reload],
  );

  const deleteDegree = useCallback(
    async (id: string): Promise<Result<void>> => {
      const deleted = await repos.deleteDegreeCascade(id);
      if (!deleted) {
        return storageFailure('Could not delete the program. It may already be gone.');
      }
      if (settingsRef.current.activeDegreeId === id) {
        const updated = await commitSettings({ ...settingsRef.current, activeDegreeId: null });
        if (!updated.success) {
          console.warn('[PakiGPA] active degree pointer not persisted:', updated.error.message);
        }
      }
      reload();
      return ok(undefined);
    },
    [commitSettings, reload],
  );

  const setDegreeScale = useCallback(
    async (degreeId: string, scaleId: string): Promise<Result<void>> => {
      if (!allScales.some((s) => s.id === scaleId)) {
        return invalidFailure('Choose a grading scale from the list.');
      }
      const updated = await repos.updateDegree(degreeId, { scaleId });
      if (!updated) {
        return storageFailure('Could not change the grading scale. Try again.');
      }
      reload();
      return ok(undefined);
    },
    [allScales, reload],
  );

  const addSemester = useCallback(
    async (degreeId: string, input: SemesterInput): Promise<Result<Semester>> => {
      const parsed = semesterInputSchema.safeParse(input);
      if (!parsed.success) {
        return invalidFailure('Fix the highlighted fields.', zodFieldErrors(parsed.error));
      }
      if (!degrees.some((d) => d.id === degreeId)) {
        return notFoundFailure('That program no longer exists.');
      }
      const maxOrder = semesters
        .filter((s) => s.degreeId === degreeId)
        .reduce((max, s) => Math.max(max, s.sortOrder), 0);
      const semester: Semester = {
        id: newId(),
        degreeId,
        name: parsed.data.name,
        term: parsed.data.term && parsed.data.term.length > 0 ? parsed.data.term : null,
        sortOrder: maxOrder + 1,
        createdAt: new Date().toISOString(),
      };
      const inserted = await repos.insertSemester(semester);
      if (!inserted) {
        return storageFailure('Could not save the semester. Try again.');
      }
      reload();
      return ok(semester);
    },
    [degrees, semesters, reload],
  );

  const editSemester = useCallback(
    async (id: string, input: SemesterInput): Promise<Result<void>> => {
      const parsed = semesterInputSchema.safeParse(input);
      if (!parsed.success) {
        return invalidFailure('Fix the highlighted fields.', zodFieldErrors(parsed.error));
      }
      const updated = await repos.updateSemester(id, {
        name: parsed.data.name,
        term: parsed.data.term && parsed.data.term.length > 0 ? parsed.data.term : null,
      });
      if (!updated) {
        return storageFailure('Could not save the semester. It may have been deleted.');
      }
      reload();
      return ok(undefined);
    },
    [reload],
  );

  const removeSemester = useCallback(
    async (id: string): Promise<Result<void>> => {
      const deleted = await repos.deleteSemester(id);
      if (!deleted) {
        return storageFailure('Could not delete the semester. It may already be gone.');
      }
      reload();
      return ok(undefined);
    },
    [reload],
  );

  const moveSemester = useCallback(
    async (id: string, newPosition: number): Promise<Result<void>> => {
      const moved = await repos.reorderSemester(id, newPosition);
      if (!moved) {
        return storageFailure('Could not reorder the semesters. Try again.');
      }
      reload();
      return ok(undefined);
    },
    [reload],
  );

  const cloneSemester = useCallback(
    async (id: string): Promise<Result<void>> => {
      const source = semesters.find((s) => s.id === id);
      if (!source) {
        return notFoundFailure('That semester no longer exists.');
      }
      const existingNames = new Set(
        semesters.filter((s) => s.degreeId === source.degreeId).map((s) => s.name),
      );
      let suffix = 2;
      let candidate = `${source.name} (Copy)`;
      while (existingNames.has(candidate)) {
        suffix += 1;
        candidate = `${source.name} (Copy ${suffix})`;
      }
      const copied = await repos.duplicateSemester(id, candidate, newId());
      if (!copied) {
        return storageFailure('Could not duplicate the semester. Try again.');
      }
      reload();
      return ok(undefined);
    },
    [semesters, reload],
  );

  const addCourse = useCallback(
    async (semesterId: string, input: CourseInput): Promise<Result<Course>> => {
      const parsed = courseInputSchema.safeParse(input);
      if (!parsed.success) {
        return invalidFailure('Fix the highlighted fields.', zodFieldErrors(parsed.error));
      }
      if (!semesters.some((s) => s.id === semesterId)) {
        return notFoundFailure('That semester no longer exists.');
      }
      const maxOrder = courses
        .filter((c) => c.semesterId === semesterId)
        .reduce((max, c) => Math.max(max, c.sortOrder), 0);
      const letter =
        parsed.data.gradeLetter !== null && parsed.data.gradeLetter.length > 0
          ? parsed.data.gradeLetter
          : null;
      const course: Course = {
        id: newId(),
        semesterId,
        name: parsed.data.name,
        creditHours: parsed.data.creditHours,
        gradeLetter: letter,
        marksPct: parsed.data.marksPct,
        sortOrder: maxOrder + 1,
        createdAt: new Date().toISOString(),
      };
      const inserted = await repos.insertCourse(course);
      if (!inserted) {
        return storageFailure('Could not save the course. Try again.');
      }
      reload();
      return ok(course);
    },
    [semesters, courses, reload],
  );

  const editCourse = useCallback(
    async (id: string, input: CourseInput): Promise<Result<void>> => {
      const parsed = courseInputSchema.safeParse(input);
      if (!parsed.success) {
        return invalidFailure('Fix the highlighted fields.', zodFieldErrors(parsed.error));
      }
      const letter =
        parsed.data.gradeLetter !== null && parsed.data.gradeLetter.length > 0
          ? parsed.data.gradeLetter
          : null;
      const updated = await repos.updateCourse(id, {
        name: parsed.data.name,
        creditHours: parsed.data.creditHours,
        gradeLetter: letter,
        marksPct: parsed.data.marksPct,
      });
      if (!updated) {
        return storageFailure('Could not save changes to the course. It may have been deleted.');
      }
      reload();
      return ok(undefined);
    },
    [reload],
  );

  const removeCourse = useCallback(
    async (id: string): Promise<Result<void>> => {
      const deleted = await repos.deleteCourse(id);
      if (!deleted) {
        return storageFailure('Could not delete the course. It may already be gone.');
      }
      reload();
      return ok(undefined);
    },
    [reload],
  );

  const saveCustomScale = useCallback(
    async (input: CustomScaleInput, id?: string): Promise<Result<GradingScale>> => {
      const parsed = customScaleSchema.safeParse(input);
      if (!parsed.success) {
        return {
          success: false,
          error: invalidInput('Please fix the highlighted fields', zodFieldErrors(parsed.error)),
        };
      }
      if (id && BUILTIN_SCALES.some((s) => s.id === id)) {
        return invalidFailure('Built-in grading scales cannot be edited.');
      }
      const existing = id ? customScales.find((s) => s.id === id) : undefined;
      if (id && !existing) {
        return notFoundFailure('That custom scale no longer exists.');
      }
      const scale: GradingScale = {
        id: id ?? newId(),
        name: parsed.data.name,
        university: parsed.data.university,
        kind: parsed.data.kind,
        isBuiltin: false,
        grades: parsed.data.grades.map((g) => ({ ...g, id: newId() })),
        note: null,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      const saved = await repos.upsertCustomScale(scale);
      if (!saved) {
        return storageFailure('Could not save the scale. Try again.');
      }
      reload();
      return ok(scale);
    },
    [customScales, reload],
  );

  const removeCustomScale = useCallback(
    async (id: string): Promise<Result<void>> => {
      if (!customScales.some((s) => s.id === id)) {
        return notFoundFailure('That custom scale no longer exists.');
      }
      const usedBy = degrees.filter((d) => d.scaleId === id);
      if (usedBy.length > 0) {
        const names = usedBy.map((d) => d.name).join(', ');
        return err({
          code: 'conflict',
          message: `This scale is in use by ${names}. Switch ${usedBy.length === 1 ? 'that program' : 'those programs'} to another scale first.`,
        });
      }
      const deleted = await repos.deleteCustomScale(id);
      if (!deleted) {
        return storageFailure('Could not delete the scale. It may have been used by a program.');
      }
      reload();
      return ok(undefined);
    },
    [customScales, degrees, reload],
  );

  const buildBackup = useCallback(
    (): BackupPayload => ({
      app: 'PakiGPA',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      degrees: [...degrees],
      semesters: [...semesters],
      courses: [...courses],
      customScales: [...customScales],
      settings,
    }),
    [degrees, semesters, courses, customScales, settings],
  );

  const applyBackup = useCallback(
    async (payload: BackupPayload): Promise<Result<RestoreSummary>> => {
      // Validate and normalize fully BEFORE touching the database or safety copy.
      const parsed = backupPayloadSchema.safeParse(payload);
      if (!parsed.success) {
        return invalidFailure(
          'This backup is not valid. Nothing was changed.',
          zodFieldErrors(parsed.error),
        );
      }
      const normalized = normalizeBackupPayload(parsed.data);

      // Pre-restore safety copy of the current on-device data.
      const safetySaved = await saveSafetyBackup(buildBackup());
      if (!safetySaved) {
        return storageFailure(
          'Could not create a safety copy of your current data. Nothing was changed.',
        );
      }

      const restored = await repos.restoreAll({
        degrees: [...normalized.degrees],
        semesters: [...normalized.semesters],
        courses: [...normalized.courses],
        customScales: [...normalized.customScales],
      });
      if (!restored) {
        return storageFailure('Restore failed. Your existing data was not changed.');
      }

      const settingsPersisted = await saveSettings(normalized.settings);
      // Always reflect restored data in memory; report whether settings persisted.
      applySettings(normalized.settings);
      reload();
      return ok({
        degrees: normalized.degrees.length,
        semesters: normalized.semesters.length,
        courses: normalized.courses.length,
        customScales: normalized.customScales.length,
        settingsPersisted,
      });
    },
    [applySettings, buildBackup, reload],
  );

  const restoreSafetyBackup = useCallback(async (): Promise<Result<RestoreSummary>> => {
    const payload = await loadSafetyBackup();
    if (!payload) {
      return notFoundFailure('No previous data snapshot is available to restore.');
    }
    return applyBackup(payload);
  }, [applyBackup]);

  const hasSafetyBackup = useCallback((): Promise<boolean> => storedHasSafetyBackup(), []);

  const clearAllData = useCallback(async (): Promise<Result<void>> => {
    const wiped = await repos.wipeAllData();
    if (!wiped) {
      return storageFailure('Could not clear your data. Nothing was deleted.');
    }
    const [settingsCleared, safetyCleared] = await Promise.all([
      clearSettings(),
      clearSafetyBackup(),
    ]);
    applySettings(DEFAULT_SETTINGS);
    reload();
    if (!settingsCleared || !safetyCleared) {
      return storageFailure(
        'Your academic data was cleared, but some app preferences could not be reset.',
      );
    }
    return ok(undefined);
  }, [applySettings, reload]);

  const value = useMemo<AppStore>(
    () => ({
      ready,
      settings,
      degrees,
      semesters,
      courses,
      customScales,
      activeDegree,
      activeScale,
      semesterSummaries,
      cumulative,
      resolveScale,
      allScales,
      setSettings,
      completeOnboarding,
      addDegree,
      renameDegree,
      deleteDegree,
      setDegreeScale,
      addSemester,
      editSemester,
      removeSemester,
      moveSemester,
      cloneSemester,
      addCourse,
      editCourse,
      removeCourse,
      saveCustomScale,
      removeCustomScale,
      buildBackup,
      applyBackup,
      restoreSafetyBackup,
      hasSafetyBackup,
      clearAllData,
    }),
    [
      ready,
      settings,
      degrees,
      semesters,
      courses,
      customScales,
      activeDegree,
      activeScale,
      semesterSummaries,
      cumulative,
      resolveScale,
      allScales,
      setSettings,
      completeOnboarding,
      addDegree,
      renameDegree,
      deleteDegree,
      setDegreeScale,
      addSemester,
      editSemester,
      removeSemester,
      moveSemester,
      cloneSemester,
      addCourse,
      editCourse,
      removeCourse,
      saveCustomScale,
      removeCustomScale,
      buildBackup,
      applyBackup,
      restoreSafetyBackup,
      hasSafetyBackup,
      clearAllData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppStore {
  const ctx = useContext(AppContext);
  if (ctx === null) {
    throw new Error('useApp must be used inside <AppProvider>');
  }
  return ctx;
}
