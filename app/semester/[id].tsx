import React, { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowDown, ArrowUp, BookOpen, Copy, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { EmptyState } from '@/ui/components/EmptyState';
import { ModalSheet } from '@/ui/components/ModalSheet';
import { TextField } from '@/ui/components/TextField';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { formatGpa, isInProgress } from '@/lib/calculator';
import { hapticLight, hapticMedium, hapticSuccess, hapticWarning } from '@/lib/haptics';
import type { CourseResolution } from '@/types';

/** 44pt+ icon button used in the semester action bar. */
function ActionIcon({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => {
        hapticLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.actionIcon,
        { backgroundColor: theme.colors.inputBg },
        pressed ? { opacity: 0.7, transform: [{ scale: 0.94 }] } : null,
      ]}
    >
      {children}
    </Pressable>
  );
}

/** Semester detail: course list, live GPA, rename/duplicate/reorder/delete. */
export default function SemesterDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const app = useApp();
  const params = useLocalSearchParams<{ id: string }>();
  const semesterId = typeof params.id === 'string' ? params.id : '';

  const summary = useMemo(
    () => app.semesterSummaries.find((s) => s.semester.id === semesterId) ?? null,
    [app.semesterSummaries, semesterId],
  );

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [termText, setTermText] = useState('');

  const courses = useMemo(() => (summary ? [...summary.courses] : []), [summary]);

  const confirmDelete = useCallback(() => {
    if (!summary) return;
    hapticWarning();
    Alert.alert(
      `Delete ${summary.semester.name}?`,
      `This will also delete all ${summary.courses.length} ${summary.courses.length === 1 ? 'course' : 'courses'} in it. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const result = await app.removeSemester(summary.semester.id);
              if (!result.success) {
                Alert.alert('Could not delete semester', result.error.message);
                return;
              }
              router.back();
            })();
          },
        },
      ],
    );
  }, [app, router, summary]);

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
    void (async () => {
      const result = await app.editSemester(summary.semester.id, {
        name: trimmed,
        term: termText.trim().length > 0 ? termText.trim() : null,
      });
      if (!result.success) {
        Alert.alert('Could not save semester', result.error.message);
        return;
      }
      hapticSuccess();
      setRenameOpen(false);
    })();
  }, [app, renameText, termText, summary]);

  const renderCourse = useCallback(
    ({ item }: { item: CourseResolution }) => (
      <Pressable
        onPress={() => {
          hapticLight();
          router.push({ pathname: '/course/edit', params: { courseId: item.course.id } });
        }}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${item.course.name}. ${item.course.creditHours} credit hours. Grade ${item.matchedLetter ?? (item.course.marksPct !== null ? `${item.course.marksPct}%` : item.course.gradeLetter ?? 'not set')}.`}
        style={({ pressed }) => [styles.courseCardWrapper, { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}
      >
        <Card>
          <View style={styles.courseRow}>
            <View style={styles.courseInfo}>
              <Text style={[styles.courseName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]} numberOfLines={1}>
                {item.course.name}
              </Text>
              <Text style={[styles.courseMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                {item.course.creditHours.toFixed(2)} {item.course.creditHours === 1 ? 'Credit' : 'Credits'}
                {item.course.marksPct !== null ? ` · ${item.course.marksPct}%` : ''}
              </Text>
            </View>
            <View style={styles.courseGrade}>
              {isInProgress(item.course) ? (
                <View style={[styles.progressBadge, { backgroundColor: theme.colors.secondarySoft }]}>
                  <Text style={[styles.progressText, { color: theme.colors.secondary, fontFamily: theme.fonts.medium }]}>
                    In Progress
                  </Text>
                </View>
              ) : (
                <>
                  <Text
                    style={[
                      styles.gradeLetter,
                      {
                        color: item.unresolved ? theme.colors.warning : theme.colors.accent,
                        fontFamily: theme.fonts.bold,
                      },
                    ]}
                  >
                    {item.matchedLetter ?? item.course.gradeLetter ?? '—'}
                  </Text>
                  <Text style={[styles.gradePoints, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
                    {item.points === null ? 'not counted' : `${item.points.toFixed(1)} Pts`}
                  </Text>
                </>
              )}
            </View>
            <Pencil size={15} color={theme.colors.textTertiary} style={styles.pencil} />
          </View>
        </Card>
      </Pressable>
    ),
    [router, theme],
  );

  if (!summary) {
    return (
      <Screen>
        <Header title="Semester" />
        <EmptyState
          icon={<BookOpen size={34} color={theme.colors.accent} />}
          title="Semester not found"
          message="This semester may have been deleted. Go back and pick another one."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title={summary.semester.name}
        subtitle={summary.semester.term ?? app.activeDegree?.name ?? undefined}
      />

      {/* Semester action bar (edit · duplicate · reorder · delete) */}
      <View style={[styles.actionBar, { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder }]}>
        <ActionIcon label="Rename semester" onPress={openRename}>
          <Pencil size={18} color={theme.colors.textPrimary} />
        </ActionIcon>
        <ActionIcon label="Duplicate semester as template" onPress={onDuplicate}>
          <Copy size={18} color={theme.colors.textPrimary} />
        </ActionIcon>
        <ActionIcon label="Move semester earlier" onPress={() => onMove(-1)}>
          <ArrowUp size={18} color={theme.colors.textPrimary} />
        </ActionIcon>
        <ActionIcon label="Move semester later" onPress={() => onMove(1)}>
          <ArrowDown size={18} color={theme.colors.textPrimary} />
        </ActionIcon>
        <ActionIcon label="Delete semester" onPress={confirmDelete}>
          <Trash2 size={18} color={theme.colors.danger} />
        </ActionIcon>
      </View>

      <FlatList
        data={courses}
        keyExtractor={(item) => item.course.id}
        renderItem={renderCourse}
        ListHeaderComponent={
          <Card accessibilityLabel={`Semester GPA ${formatGpa(summary.gpa)}, ${summary.credits} graded credits`}>
            <View style={styles.gpaRow}>
              <View>
                <Text style={[styles.gpaValue, { color: theme.colors.accent, fontFamily: theme.fonts.bold }]}>
                  {formatGpa(summary.gpa)}
                </Text>
                <Text style={[styles.gpaCaption, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
                  Semester GPA
                </Text>
              </View>
              <View style={styles.gpaMeta}>
                <Text style={[styles.metaValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                  {summary.credits.toFixed(2)}
                </Text>
                <Text style={[styles.metaCaption, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
                  credit hours
                </Text>
              </View>
              <View style={styles.gpaMeta}>
                <Text style={[styles.metaValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                  {String(summary.courses.length)}
                </Text>
                <Text style={[styles.metaCaption, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
                  courses
                </Text>
              </View>
            </View>
            {summary.unresolvedCount > 0 ? (
              <Text style={[styles.unresolvedNote, { color: theme.colors.warning, fontFamily: theme.fonts.medium }]}>
                {summary.unresolvedCount === 1
                  ? '1 grade does not match the active scale — it is excluded until fixed.'
                  : `${summary.unresolvedCount} grades do not match the active scale — they are excluded until fixed.`}
              </Text>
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

      <ModalSheet visible={renameOpen} onClose={() => setRenameOpen(false)} accessibilityLabel="Rename semester">
        <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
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
          <Button label="Cancel" variant="ghost" onPress={() => setRenameOpen(false)} style={styles.sheetBtn} strongHaptic={false} />
          <Button label="Save" onPress={saveRename} style={styles.sheetBtn} />
        </View>
      </ModalSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    gap: 4,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  actionIcon: {
    width: 48,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseCardWrapper: {
    marginBottom: 10,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  gpaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gpaValue: {
    fontSize: 34,
    lineHeight: 40,
  },
  gpaCaption: {
    fontSize: 12,
    marginTop: 2,
  },
  gpaMeta: {
    alignItems: 'flex-end',
  },
  metaValue: {
    fontSize: 18,
  },
  metaCaption: {
    fontSize: 11,
    marginTop: 2,
  },
  unresolvedNote: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 12,
  },
  courseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  courseInfo: {
    flex: 1,
    marginRight: 8,
  },
  courseName: {
    fontSize: 15,
  },
  courseMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  courseGrade: {
    alignItems: 'flex-end',
    marginRight: 6,
  },
  progressBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  progressText: {
    fontSize: 11,
  },
  gradeLetter: {
    fontSize: 17,
  },
  gradePoints: {
    fontSize: 11,
    marginTop: 1,
  },
  pencil: {
    marginLeft: 4,
  },
  footerActions: {
    marginTop: 16,
  },
  sheetTitle: {
    fontSize: 18,
    marginBottom: 12,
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
});
