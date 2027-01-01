import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookOpen, Trash2 } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Button } from '@/ui/components/Button';
import { TextField } from '@/ui/components/TextField';
import { GradePicker } from '@/ui/components/GradePicker';
import { EmptyState } from '@/ui/components/EmptyState';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { parseCreditHours, parseMarksPct, parseNumber } from '@/lib/validation';
import { initialCourseEntry, resolveCourseFields, type EntryMode } from '@/lib/courseEditor';
import { findGradeByPct } from '@/lib/calculator';
import { hapticSuccess, hapticWarning } from '@/lib/haptics';
import { showSavedToast } from '@/lib/toast';

/**
 * Add / edit course modal. Input modes: letter grade via picker, or raw
 * marks percentage mapped through the active scale. Inline validation on
 * every field — invalid input never saves silently.
 */
export default function CourseEditorScreen() {
  const theme = useTheme();
  const router = useRouter();
  const app = useApp();
  const params = useLocalSearchParams<{ courseId?: string; semesterId?: string }>();

  const editingCourseId = typeof params.courseId === 'string' ? params.courseId : null;
  const semesterIdParam = typeof params.semesterId === 'string' ? params.semesterId : null;

  const existing = useMemo(
    () => (editingCourseId ? app.courses.find((c) => c.id === editingCourseId) ?? null : null),
    [app.courses, editingCourseId],
  );

  const activeSemesterId = existing?.semesterId ?? semesterIdParam ?? null;

  // Derive initial entry mode/fields from the course being edited so a
  // marks-only course opens in Marks mode and never loses its marks on save.
  const initialEntry = useMemo(() => initialCourseEntry(existing), [existing]);

  const [name, setName] = useState(existing?.name ?? '');
  const [creditText, setCreditText] = useState(existing ? String(existing.creditHours) : '');
  const [mode, setMode] = useState<EntryMode>(initialEntry.mode);
  const [letter, setLetter] = useState<string | null>(initialEntry.letter);
  const [marksText, setMarksText] = useState(initialEntry.marksText);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; creditHours?: string; marksPct?: string; grade?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const semesterName = useMemo(
    () => app.semesters.find((s) => s.id === activeSemesterId)?.name ?? 'Semester',
    [app.semesters, activeSemesterId],
  );

  // Edit-request guard: if a courseId was passed but is not present in the
  // loaded data (cold-start race, stale link, or the course was deleted),
  // refuse to render the form — saving would otherwise create a duplicate.
  const editingMissing = editingCourseId !== null && existing === null;

  const gradeFromMarks = useMemo(() => {
    const marks = parseNumber(marksText);
    if (marks === null) return null;
    return findGradeByPct(app.activeScale, marks);
  }, [marksText, app.activeScale]);

  const onSave = useCallback(async () => {
    const errors: typeof fieldErrors = {};

    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      errors.name = 'Course name is required';
    }

    const credits = parseCreditHours(creditText);
    if (!credits.success) {
      errors.creditHours = credits.error.fieldErrors?.creditHours ?? 'Enter valid credit hours';
    }

    let gradeLetterValue: string | null = null;
    let marksValue: number | null = null;

    if (mode === 'grade') {
      // No letter picked → the course is saved as In Progress (excluded
      // from GPA until a grade is entered).
      gradeLetterValue = letter;
    } else {
      const marks = parseMarksPct(marksText);
      if (!marks.success) {
        errors.marksPct = marks.error.fieldErrors?.marksPct ?? 'Enter valid marks (0-100)';
      } else {
        marksValue = marks.data;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    if (!activeSemesterId || !credits.success) return;

    // Preserve the opposing field unless the user explicitly switched mode.
    const fields = resolveCourseFields({
      mode,
      letter,
      marksValue,
      existing,
      switchedMode: initialEntry.mode !== mode,
    });
    if (mode === 'grade') gradeLetterValue = fields.gradeLetter;

    setFormError(null);
    setSaving(true);
    try {
      const input = {
        name: trimmedName,
        creditHours: credits.data,
        gradeLetter: fields.gradeLetter,
        marksPct: fields.marksPct,
      };
      if (existing) {
        const result = await app.editCourse(existing.id, input);
        if (!result.success) {
          setFormError(result.error.message);
          return;
        }
        hapticSuccess();
        router.back();
      } else {
        const result = await app.addCourse(activeSemesterId, input);
        if (!result.success) {
          const serverFields = result.error.fieldErrors;
          if (serverFields && Object.keys(serverFields).length > 0) {
            setFieldErrors({
              name: serverFields.name,
              creditHours: serverFields.creditHours,
              marksPct: serverFields.marksPct,
              grade: serverFields.gradeLetter ?? serverFields.grade,
            });
          }
          setFormError(result.error.message);
          return;
        }
        hapticSuccess();
        router.back();
      }
    } finally {
      setSaving(false);
    }
  }, [activeSemesterId, app, creditText, existing, initialEntry.mode, letter, marksText, mode, name]);

  if (editingMissing) {
    return (
      <Screen noAnimation>
        <Header title="Course" />
        <EmptyState
          icon={<BookOpen size={34} color={theme.colors.accent} />}
          title="Course not found"
          message="This course may have been deleted. Go back and try again."
        />
      </Screen>
    );
  }

  if (!activeSemesterId) {
    return (
      <Screen noAnimation>
        <Header title="Course" />
        <EmptyState
          icon={<BookOpen size={34} color={theme.colors.accent} />}
          title="No semester selected"
          message="Open a semester first, then add courses to it."
        />
      </Screen>
    );
  }

  return (
    <Screen noAnimation>
      <Header title={existing ? 'Edit Course' : 'Add Course'} subtitle={semesterName} />
      <View style={styles.body}>
        <TextField
          label="Course name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
          }}
          placeholder="e.g. Programming Fundamentals"
          maxLength={120}
          accessibilityLabel="Course name"
          error={fieldErrors.name}
          autoFocus={!existing}
        />
        <View style={styles.creditRow}>
          <TextField
            label="Credit hours"
            value={creditText}
            onChangeText={(t) => {
              setCreditText(t);
              if (fieldErrors.creditHours) setFieldErrors((p) => ({ ...p, creditHours: undefined }));
            }}
            keyboardType="decimal-pad"
            placeholder="e.g. 3"
            accessibilityLabel="Credit hours"
            error={fieldErrors.creditHours}
            helper="Supports fractions like 0.75 or 1.5"
            style={styles.creditField}
          />
          <View style={styles.modeToggle} accessibilityRole="radiogroup" accessibilityLabel="Grade entry mode">
            <Text style={[styles.modeLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>Entry mode</Text>
            <View style={styles.modeButtons}>
              <Pressable
                onPress={() => {
                  setMode('grade');
                  setFormError(null);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: mode === 'grade' }}
                accessibilityLabel="Letter grade entry"
                style={[styles.modeBtn, { backgroundColor: mode === 'grade' ? theme.colors.accent : 'transparent', borderColor: mode === 'grade' ? theme.colors.accent : theme.colors.cardBorder }]}
              >
                <Text style={{ color: mode === 'grade' ? theme.colors.accentOn : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                  Letter
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMode('marks');
                  setFormError(null);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: mode === 'marks' }}
                accessibilityLabel="Marks percentage entry"
                style={[styles.modeBtn, { backgroundColor: mode === 'marks' ? theme.colors.accent : 'transparent', borderColor: mode === 'marks' ? theme.colors.accent : theme.colors.cardBorder }]}
              >
                <Text style={{ color: mode === 'marks' ? theme.colors.accentOn : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                  Marks
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {mode === 'grade' ? (
          <View>
            <GradePicker
              scale={app.activeScale}
              value={letter}
              onChange={(l) => {
                setLetter(l);
                if (fieldErrors.grade) setFieldErrors((p) => ({ ...p, grade: undefined }));
              }}
              error={fieldErrors.grade}
            />
            <Text style={[styles.inProgressHint, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
              Leave the grade empty to save this course as In Progress — it won't affect the GPA until graded.
            </Text>
          </View>
        ) : (
          <View>
            <TextField
              label="Marks percentage"
              value={marksText}
              onChangeText={(t) => {
                setMarksText(t);
                if (fieldErrors.marksPct) setFieldErrors((p) => ({ ...p, marksPct: undefined }));
              }}
              keyboardType="decimal-pad"
              placeholder="e.g. 87.5"
              accessibilityLabel="Marks percentage"
              error={fieldErrors.marksPct}
              helper={
                gradeFromMarks
                  ? `Maps to grade ${gradeFromMarks.letter} (${gradeFromMarks.points.toFixed(2)} points) on ${app.activeScale.name}`
                  : 'Enter 0-100; mapped through the active grading scale'
              }
            />
          </View>
        )}

        {formError ? (
          <Text style={[styles.formError, { color: theme.colors.danger, fontFamily: theme.fonts.medium }]} accessibilityRole="alert">
            {formError}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <Button label="Cancel" variant="ghost" onPress={() => router.back()} style={styles.actionBtn} strongHaptic={false} />
          <Button label={existing ? 'Save Changes' : 'Add Course'} onPress={() => void onSave()} loading={saving} style={styles.actionBtn} />
        </View>
        {existing ? (
          <Button
            label="Delete Course"
            variant="danger"
            size="lg"
            onPress={() => {
              hapticWarning();
              Alert.alert(
                `Delete ${existing.name}?`,
                'This course will be removed from this semester. This can\'t be undone.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => {
                      void (async () => {
                        const result = await app.removeCourse(existing.id);
                        if (!result.success) {
                          Alert.alert('Could not delete course', result.error.message);
                          return;
                        }
                        showSavedToast('Course deleted.');
                        router.back();
                      })();
                    },
                  },
                ],
              );
            }}
            style={styles.deleteBtn}
            icon={<Trash2 size={16} color={theme.colors.danger} />}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  inProgressHint: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  creditRow: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 14,
    alignItems: 'flex-start',
  },
  creditField: {
    flex: 1,
  },
  modeToggle: {
    flex: 1.2,
  },
  modeLabel: {
    fontSize: 13,
    marginBottom: 6,
  },
  modeButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formError: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
  },
  actionBtn: {
    flex: 1,
  },
  deleteBtn: {
    marginTop: 12,
    alignSelf: 'stretch',
  },
});
