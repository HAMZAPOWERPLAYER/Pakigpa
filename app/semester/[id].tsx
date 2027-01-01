import React, { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Clock3,
  Copy,
  Pencil,
  Percent,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { EmptyState } from '@/ui/components/EmptyState';
import { ModalSheet } from '@/ui/components/ModalSheet';
import { TextField } from '@/ui/components/TextField';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useApp } from '@/store/AppContext';
import { formatGpa, scaleMaxPoints } from '@/lib/calculator';
import { hapticLight, hapticMedium, hapticSuccess, hapticWarning } from '@/lib/haptics';
import { showSavedToast } from '@/lib/toast';
import {
  courseGradeText,
  coursePointsText,
  courseRowAccessibilityLabel,
  courseStatus,
  formatCreditValue,
  formatMarksPct,
  formatScaleMax,
  semesterCompletion,
  semesterPosition,
  semesterStatus,
  semesterStatusLabel,
} from '@/lib/part5HomeSemesters';
import type { CourseResolution } from '@/types';

/* ------------------------------------------------------------------ */
/* Action bar button (44pt+ target with visible label)                 */
/* ------------------------------------------------------------------ */

function ActionBarButton({
  label,
  icon,
  onPress,
  disabled = false,
  destructive = false,
  accessibilityLabel,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const color = destructive ? theme.colors.danger : theme.colors.textPrimary;
  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        hapticLight();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.actionButton,
        {
          backgroundColor: pressed && !disabled ? theme.colors.inputBg : 'transparent',
          opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {icon}
      <Text
        style={[styles.actionButtonLabel, { color, fontFamily: theme.fonts.medium }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Accessible confirmation dialog (replaces destructive Alerts)       */
/* ------------------------------------------------------------------ */

function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  busy = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const theme = useTheme();
  return (
    <ModalSheet
      visible={visible}
      onClose={() => {
        if (!busy) onCancel();
      }}
      accessibilityLabel={title}
    >
      <View style={[styles.confirmIconWrap, { backgroundColor: theme.colors.dangerSoft }]}>
        <TriangleAlert size={26} color={theme.colors.danger} />
      </View>
      <Text
        style={[styles.confirmTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
      >
        {title}
      </Text>
      <Text
        style={[styles.confirmMessage, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
      >
        {message}
      </Text>
      <View style={styles.confirmActions}>
        <Button
          label="Cancel"
          variant="ghost"
          onPress={onCancel}
          style={styles.confirmBtn}
          disabled={busy}
          strongHaptic={false}
        />
        <Button
          label={confirmLabel}
          variant="danger"
          onPress={onConfirm}
          loading={busy}
          style={styles.confirmBtn}
          accessibilityLabel={`${confirmLabel} — this cannot be undone`}
        />
      </View>
    </ModalSheet>
  );
}

/* ------------------------------------------------------------------ */
/* Course card                                                        */
/* ------------------------------------------------------------------ */

function MetaChip({ icon, text }: { icon: React.ReactNode; text: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.metaChip, { backgroundColor: theme.colors.surfaceMuted }]}>
      {icon}
      <Text style={[styles.metaChipText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function CourseCard({
  resolution,
  onEdit,
  onDelete,
}: {
  resolution: CourseResolution;
  onEdit: (courseId: string) => void;
  onDelete: (resolution: CourseResolution) => void;
}) {
  const theme = useTheme();
  const course = resolution.course;
  const status = courseStatus(resolution);

  const gradeColor =
    status === 'unresolved'
      ? theme.colors.warning
      : status === 'in-progress'
        ? theme.colors.secondary
        : theme.colors.accent;

  return (
    <Card style={styles.courseCard}>
      <Pressable
        onPress={() => onEdit(course.id)}
        accessibilityRole="button"
        accessibilityLabel={courseRowAccessibilityLabel(resolution)}
        accessibilityHint="Opens the course editor"
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      >
        <View style={styles.courseTopRow}>
          <View style={styles.courseInfo}>
            <Text
              style={[styles.courseName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
              numberOfLines={3}
            >
              {course.name}
            </Text>
            <View style={styles.chipRow}>
              <MetaChip
                icon={<Clock3 size={12} color={theme.colors.textSecondary} />}
                text={`${formatCreditValue(course.creditHours)} ${course.creditHours === 1 ? 'credit' : 'credits'}`}
              />
              {course.marksPct !== null && Number.isFinite(course.marksPct) ? (
                <MetaChip
                  icon={<Percent size={12} color={theme.colors.textSecondary} />}
                  text={`Marks ${formatMarksPct(course.marksPct)}`}
                />
              ) : null}
              {course.marksPct === null && course.gradeLetter ? (
                <MetaChip
                  icon={<Award size={12} color={theme.colors.textSecondary} />}
                  text={`Letter ${course.gradeLetter}`}
                />
              ) : null}
            </View>
          </View>

          <View style={styles.courseGradeBlock}>
            {status === 'in-progress' ? (
              <View style={[styles.statusPill, { backgroundColor: theme.colors.secondarySoft }]}>
                <Text style={[styles.statusPillText, { color: theme.colors.secondaryStrong, fontFamily: theme.fonts.bold }]}>
                  In progress
                </Text>
              </View>
            ) : (
              <>
                <Text
                  style={[styles.courseGradeLetter, { color: gradeColor, fontFamily: theme.fonts.bold }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {courseGradeText(resolution)}
                </Text>
                <Text
                  style={[styles.coursePoints, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
                  numberOfLines={1}
                >
                  {coursePointsText(resolution)}
                </Text>
                {status === 'unresolved' ? (
                  <View style={[styles.unresolvedPill, { backgroundColor: theme.colors.warningSoft }]}>
                    <TriangleAlert size={11} color={theme.colors.warning} />
                    <Text style={[styles.unresolvedPillText, { color: theme.colors.warning, fontFamily: theme.fonts.bold }]}>
                      Unresolved
                    </Text>
                  </View>
                ) : null}
              </>
            )}
          </View>
        </View>
      </Pressable>

      <View style={[styles.courseActions, { borderTopColor: theme.colors.cardBorder }]}>
        <Pressable
          onPress={() => onEdit(course.id)}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${course.name}`}
          style={({ pressed }) => [
            styles.courseEditBtn,
            { backgroundColor: theme.colors.accentSoft, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Pencil size={15} color={theme.colors.accent} />
          <Text style={[styles.courseEditText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>
            Edit course
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onDelete(resolution)}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${course.name}`}
          style={({ pressed }) => [
            styles.courseDeleteBtn,
            { backgroundColor: theme.colors.dangerSoft, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Trash2 size={17} color={theme.colors.danger} />
        </Pressable>
      </View>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Semester detail screen                                             */
/* ------------------------------------------------------------------ */

/** Semester detail: course list, live GPA, rename/duplicate/reorder/delete. */
export default function SemesterDetailScreen() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const app = useApp();
  const params = useLocalSearchParams<{ id: string }>();
  const semesterId = typeof params.id === 'string' ? params.id : '';

  const summary = useMemo(
    () => app.semesterSummaries.find((s) => s.semester.id === semesterId) ?? null,
    [app.semesterSummaries, semesterId],
  );

  const maxPoints = useMemo(() => scaleMaxPoints(app.activeScale), [app.activeScale]);
  const position = useMemo(
    () => semesterPosition(app.semesterSummaries, semesterId),
    [app.semesterSummaries, semesterId],
  );

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [termText, setTermText] = useState('');
  const [renameSaving, setRenameSaving] = useState(false);

  const [deleteSemesterOpen, setDeleteSemesterOpen] = useState(false);
  const [deleteSemesterBusy, setDeleteSemesterBusy] = useState(false);
  const [courseToDelete, setCourseToDelete] = useState<CourseResolution | null>(null);
  const [deleteCourseBusy, setDeleteCourseBusy] = useState(false);

  const courses = useMemo(() => (summary ? [...summary.courses] : []), [summary]);
  const completion = useMemo(
    () => (summary ? semesterCompletion(summary) : { graded: 0, total: 0, ratio: 0 }),
    [summary],
  );
  const status = summary ? semesterStatus(summary) : 'empty';

  /* ---------------- Delete semester (same store call + semantics) ---------------- */
  const requestDeleteSemester = useCallback(() => {
    if (!summary) return;
    hapticWarning();
    setDeleteSemesterOpen(true);
  }, [summary]);

  const performDeleteSemester = useCallback(async () => {
    if (!summary) return;
    setDeleteSemesterBusy(true);
    const result = await app.removeSemester(summary.semester.id);
    if (!result.success) {
      setDeleteSemesterBusy(false);
      setDeleteSemesterOpen(false);
      Alert.alert('Could not delete semester', result.error.message);
      return;
    }
    // Success: the list reloads and this screen pops itself.
    router.back();
  }, [app, router, summary]);

  /* ---------------- Duplicate ---------------- */
  const onDuplicate = useCallback(() => {
    if (!summary) return;
    hapticMedium();
    void (async () => {
      const result = await app.cloneSemester(summary.semester.id);
      if (!result.success) {
        Alert.alert('Could not duplicate semester', result.error.message);
      }
    })();
  }, [app, summary]);

  /* ---------------- Reorder semesters ---------------- */
  const onMove = useCallback(
    (direction: -1 | 1) => {
      if (!summary || !app.activeDegree) return;
      const siblings = app.semesterSummaries;
      const index = siblings.findIndex((s) => s.semester.id === summary.semester.id);
      const target = index + direction;
      if (target < 0 || target >= siblings.length) return;
      hapticLight();
      void (async () => {
        const result = await app.moveSemester(summary.semester.id, target + 1);
        if (!result.success) {
          Alert.alert('Could not reorder semesters', result.error.message);
        }
      })();
    },
    [app, summary],
  );

  /* ---------------- Rename / edit term ---------------- */
  const openRename = useCallback(() => {
    if (!summary) return;
    setRenameText(summary.semester.name);
    setTermText(summary.semester.term ?? '');
    setRenameOpen(true);
  }, [summary]);

  const saveRename = useCallback(() => {
    if (!summary) return;
    const trimmed = renameText.trim();
    if (trimmed.length === 0) return;
    setRenameSaving(true);
    void (async () => {
      const result = await app.editSemester(summary.semester.id, {
        name: trimmed,
        term: termText.trim().length > 0 ? termText.trim() : null,
      });
      if (!result.success) {
        setRenameSaving(false);
        Alert.alert('Could not save semester', result.error.message);
        return;
      }
      hapticSuccess();
      setRenameSaving(false);
      setRenameOpen(false);
    })();
  }, [app, renameText, termText, summary]);

  /* ---------------- Courses ---------------- */
  const openCourseEditor = useCallback(
    (courseId: string) => {
      hapticLight();
      router.push({ pathname: '/course/edit', params: { courseId } });
    },
    [router],
  );

  const requestDeleteCourse = useCallback((resolution: CourseResolution) => {
    hapticWarning();
    setCourseToDelete(resolution);
  }, []);

  const performDeleteCourse = useCallback(async () => {
    if (!courseToDelete) return;
    setDeleteCourseBusy(true);
    const result = await app.removeCourse(courseToDelete.course.id);
    if (!result.success) {
      setDeleteCourseBusy(false);
      setCourseToDelete(null);
      Alert.alert('Could not delete course', result.error.message);
      return;
    }
    hapticSuccess();
    showSavedToast('Course deleted.');
    setDeleteCourseBusy(false);
    setCourseToDelete(null);
  }, [app, courseToDelete]);

  const renderCourse = useCallback(
    ({ item }: { item: CourseResolution }) => (
      <CourseCard resolution={item} onEdit={openCourseEditor} onDelete={requestDeleteCourse} />
    ),
    [openCourseEditor, requestDeleteCourse],
  );

  const keyExtractor = useCallback((item: CourseResolution) => item.course.id, []);

  if (!summary) {
    return (
      <Screen noAnimation={reducedMotion}>
        <Header title="Semester" />
        <EmptyState
          icon={<BookOpen size={34} color={theme.colors.accent} />}
          title="Semester not found"
          message="This semester may have been deleted. Go back and pick another one."
        />
      </Screen>
    );
  }

  const statusColor =
    status === 'completed'
      ? theme.colors.success
      : status === 'in-progress'
        ? theme.colors.secondaryStrong
        : theme.colors.textSecondary;
  const statusBg =
    status === 'completed'
      ? theme.colors.successSoft
      : status === 'in-progress'
        ? theme.colors.secondarySoft
        : theme.colors.inputBg;

  return (
    <Screen noAnimation={reducedMotion}>
      <Header
        title={summary.semester.name}
        subtitle={summary.semester.term ?? app.activeDegree?.name ?? undefined}
      />

      {/* Semester action bar: rename · duplicate · reorder · delete */}
      <View
        style={[
          styles.actionBar,
          { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder },
        ]}
      >
        <ActionBarButton
          label="Rename"
          icon={<Pencil size={19} color={theme.colors.textPrimary} />}
          onPress={openRename}
          accessibilityLabel="Rename semester name and term"
        />
        <ActionBarButton
          label="Copy"
          icon={<Copy size={19} color={theme.colors.textPrimary} />}
          onPress={onDuplicate}
          accessibilityLabel="Duplicate semester as a template"
        />
        <ActionBarButton
          label="Earlier"
          icon={<ArrowUp size={19} color={theme.colors.textPrimary} />}
          onPress={() => onMove(-1)}
          disabled={position ? !position.canMoveEarlier : false}
          accessibilityLabel="Move semester earlier in the list"
        />
        <ActionBarButton
          label="Later"
          icon={<ArrowDown size={19} color={theme.colors.textPrimary} />}
          onPress={() => onMove(1)}
          disabled={position ? !position.canMoveLater : false}
          accessibilityLabel="Move semester later in the list"
        />
        <ActionBarButton
          label="Delete"
          icon={<Trash2 size={19} color={theme.colors.danger} />}
          onPress={requestDeleteSemester}
          destructive
          accessibilityLabel={`Delete ${summary.semester.name}`}
        />
      </View>

      <FlatList
        data={courses}
        keyExtractor={keyExtractor}
        renderItem={renderCourse}
        ListHeaderComponent={
          <Card
            style={styles.summaryCard}
            accessibilityLabel={`Semester GPA ${formatGpa(summary.gpa)} out of ${formatScaleMax(maxPoints)}. ${formatCreditValue(summary.credits)} credits, ${summary.courses.length} courses.`}
          >
            <View style={styles.summaryTop}>
              <View style={styles.summaryMain}>
                <Text
                  style={[styles.summaryEyebrow, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}
                >
                  SEMESTER GPA
                </Text>
                <View style={styles.gpaLine}>
                  <Text
                    style={[
                      styles.summaryGpa,
                      {
                        color: summary.gpa === null ? theme.colors.textTertiary : theme.colors.accent,
                        fontFamily: theme.fonts.bold,
                      },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {formatGpa(summary.gpa)}
                  </Text>
                  <Text
                    style={[styles.gpaOutOf, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
                    numberOfLines={1}
                  >
                    / {formatScaleMax(maxPoints)}
                  </Text>
                </View>
                <View style={[styles.summaryStatusPill, { backgroundColor: statusBg }]}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                  <Text style={[styles.summaryStatusText, { color: statusColor, fontFamily: theme.fonts.bold }]}>
                    {semesterStatusLabel(status)}
                  </Text>
                </View>
              </View>
              <View style={[styles.summaryIconTile, { backgroundColor: theme.colors.accentSoft }]}>
                <BookOpen size={26} color={theme.colors.accent} />
              </View>
            </View>

            <View style={[styles.summaryStats, { borderColor: theme.colors.cardBorder }]}>
              <View style={styles.summaryStat}>
                <Text style={[styles.summaryStatValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
                  {formatCreditValue(summary.credits)}
                </Text>
                <Text style={[styles.summaryStatLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                  Credits counted
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.colors.cardBorder }]} />
              <View style={styles.summaryStat}>
                <Text style={[styles.summaryStatValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
                  {String(summary.courses.length)}
                </Text>
                <Text style={[styles.summaryStatLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                  {summary.courses.length === 1 ? 'Course' : 'Courses'}
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.colors.cardBorder }]} />
              <View style={styles.summaryStat}>
                <Text style={[styles.summaryStatValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
                  {String(completion.graded)}
                </Text>
                <Text style={[styles.summaryStatLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                  Graded
                </Text>
              </View>
            </View>

            {summary.unresolvedCount > 0 ? (
              <View style={[styles.unresolvedNote, { backgroundColor: theme.colors.warningSoft }]}>
                <TriangleAlert size={16} color={theme.colors.warning} />
                <Text
                  style={[styles.unresolvedNoteText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}
                >
                  {summary.unresolvedCount === 1
                    ? '1 grade does not match the active scale — it is excluded until fixed.'
                    : `${summary.unresolvedCount} grades do not match the active scale — they are excluded until fixed.`}
                </Text>
              </View>
            ) : null}
          </Card>
        }
        ListEmptyComponent={
          <EmptyState
            icon={<BookOpen size={34} color={theme.colors.accent} />}
            title="No courses yet"
            message="Add your first course with its credit hours and grade — the GPA updates instantly."
          />
        }
        ListFooterComponent={
          <View style={styles.footerActions}>
            <Button
              label="Add Course"
              size="lg"
              onPress={() => {
                hapticLight();
                router.push({ pathname: '/course/edit', params: { semesterId: summary.semester.id } });
              }}
              icon={<Plus size={18} color={theme.colors.accentOn} />}
              accessibilityLabel="Add a course to this semester"
            />
          </View>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* Rename / edit term sheet */}
      <ModalSheet visible={renameOpen} onClose={() => setRenameOpen(false)} accessibilityLabel="Rename semester">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetScrollContent}
        >
          <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
            Edit semester
          </Text>
          <TextField
            label="Semester name"
            value={renameText}
            onChangeText={setRenameText}
            maxLength={60}
            accessibilityLabel="Semester name"
          />
          <TextField
            label="Term (optional)"
            value={termText}
            onChangeText={setTermText}
            maxLength={40}
            accessibilityLabel="Term, optional"
            containerStyle={styles.sheetGap}
          />
          <View style={styles.sheetActions}>
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => setRenameOpen(false)}
              style={styles.sheetBtn}
              strongHaptic={false}
              disabled={renameSaving}
            />
            <Button
              label="Save"
              onPress={saveRename}
              loading={renameSaving}
              disabled={renameText.trim().length === 0}
              style={styles.sheetBtn}
            />
          </View>
        </ScrollView>
      </ModalSheet>

      {/* Delete semester confirmation */}
      <ConfirmDialog
        visible={deleteSemesterOpen}
        title={`Delete ${summary.semester.name}?`}
        message={`This will also delete all ${summary.courses.length} ${
          summary.courses.length === 1 ? 'course' : 'courses'
        } in it. This can't be undone.`}
        confirmLabel="Delete semester"
        busy={deleteSemesterBusy}
        onConfirm={() => void performDeleteSemester()}
        onCancel={() => setDeleteSemesterOpen(false)}
      />

      {/* Delete course confirmation */}
      <ConfirmDialog
        visible={courseToDelete !== null}
        title={`Delete ${courseToDelete?.course.name ?? 'this course'}?`}
        message="This course will be removed from this semester. This can't be undone."
        confirmLabel="Delete course"
        busy={deleteCourseBusy}
        onConfirm={() => void performDeleteCourse()}
        onCancel={() => setCourseToDelete(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  actionButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 2,
  },
  actionButtonLabel: {
    fontSize: 10.5,
    lineHeight: 14,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  /* Summary card */
  summaryCard: {
    padding: 18,
    marginBottom: 12,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryMain: {
    flex: 1,
  },
  summaryEyebrow: {
    fontSize: 10.5,
    lineHeight: 15,
    letterSpacing: 0.9,
  },
  gpaLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 7,
    marginTop: 2,
  },
  summaryGpa: {
    fontSize: 42,
    lineHeight: 50,
    fontVariant: ['tabular-nums'],
  },
  gpaOutOf: {
    fontSize: 13,
    lineHeight: 18,
  },
  summaryStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  summaryStatusText: {
    fontSize: 11.5,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  summaryIconTile: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  summaryStat: {
    flex: 1,
    alignItems: 'center',
  },
  summaryStatValue: {
    fontSize: 19,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  summaryStatLabel: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
    textAlign: 'center',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
  },
  unresolvedNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 14,
  },
  unresolvedNoteText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  /* Course card */
  courseCard: {
    padding: 0,
    marginBottom: 10,
    overflow: 'hidden',
  },
  courseTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
  },
  courseInfo: {
    flex: 1,
  },
  courseName: {
    fontSize: 15.5,
    lineHeight: 21,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  metaChipText: {
    fontSize: 11,
    lineHeight: 15,
  },
  courseGradeBlock: {
    alignItems: 'flex-end',
    minWidth: 64,
    maxWidth: 96,
  },
  courseGradeLetter: {
    fontSize: 21,
    lineHeight: 26,
  },
  coursePoints: {
    fontSize: 10.5,
    lineHeight: 15,
    marginTop: 1,
    textAlign: 'right',
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusPillText: {
    fontSize: 11,
    lineHeight: 15,
  },
  unresolvedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
    marginTop: 5,
  },
  unresolvedPillText: {
    fontSize: 10,
    lineHeight: 14,
  },
  courseActions: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  courseEditBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  courseEditText: {
    fontSize: 13.5,
    lineHeight: 18,
  },
  courseDeleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerActions: {
    marginTop: 14,
  },
  /* Rename sheet */
  sheetScroll: {
    flexShrink: 1,
  },
  sheetScrollContent: {
    paddingBottom: 2,
  },
  sheetTitle: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 14,
  },
  sheetGap: {
    marginTop: 14,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  sheetBtn: {
    flex: 1,
  },
  /* Confirm dialog */
  confirmIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  confirmTitle: {
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  confirmMessage: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  confirmBtn: {
    flex: 1,
  },
});
