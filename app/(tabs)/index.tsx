import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ChevronRight, FileDown, GraduationCap, Plus } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card, SectionTitle } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { EmptyState } from '@/ui/components/EmptyState';
import { GpaRing } from '@/ui/components/GpaRing';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { formatGpa, isInProgress, scaleMaxPoints } from '@/lib/calculator';
import { TermBadge } from '@/ui/components/TermBadge';
import { shareTranscriptPdf } from '@/lib/export';
import { showSavedToast } from '@/lib/toast';
import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import type { SemesterSummary } from '@/types';

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const app = useApp();
  const [exporting, setExporting] = useState(false);

  const { activeDegree, activeScale, semesterSummaries, cumulative } = app;
  const maxPoints = useMemo(() => scaleMaxPoints(activeScale), [activeScale]);

  const listData = useMemo(() => [...semesterSummaries], [semesterSummaries]);

  const courseCount = useMemo(
    () => semesterSummaries.reduce((sum, s) => sum + s.courses.length, 0),
    [semesterSummaries],
  );

  const onExportPdf = useCallback(async () => {
    if (!activeDegree) return;
    setExporting(true);
    try {
      await shareTranscriptPdf(activeDegree, activeScale, semesterSummaries, cumulative);
      hapticSuccess();
      showSavedToast('Transcript exported.');
    } catch {
      Alert.alert('Export failed', 'The transcript could not be generated on this device.');
    } finally {
      setExporting(false);
    }
  }, [activeDegree, activeScale, semesterSummaries, cumulative]);

  const renderSemester = useCallback(
    ({ item }: { item: SemesterSummary }) => (
      <Pressable
        onPress={() => {
          hapticLight();
          router.push(`/semester/${item.semester.id}`);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Open ${item.semester.name}. GPA ${formatGpa(item.gpa)}, ${item.courses.length} courses, ${item.credits} credit hours.`}
        style={({ pressed }) => [
          styles.semesterCardWrapper,
          { opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        ]}
      >
        <Card elevated>
          <View style={styles.semesterRow}>
            <View style={styles.semesterInfo}>
              <View style={styles.semesterNameRow}>
                <Text style={[styles.semesterName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]} numberOfLines={1}>
                  {item.semester.name}
                </Text>
                {item.semester.term ? <TermBadge term={item.semester.term} /> : null}
              </View>
              <Text style={[styles.semesterMeta, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                {item.credits.toFixed(2)} credits · {item.courses.length}{' '}
                {item.courses.length === 1 ? 'course' : 'courses'}
                {item.courses.some((c) => isInProgress(c.course)) ? ' · In Progress' : ''}
              </Text>
            </View>
            <View style={styles.semesterGpa}>
              <Text
                style={[
                  styles.gpaValue,
                  {
                    color: item.gpa === null ? theme.colors.textTertiary : theme.colors.textPrimary,
                    fontFamily: theme.fonts.bold,
                  },
                ]}
              >
                {formatGpa(item.gpa)}
              </Text>
              <Text style={[styles.gpaLabel, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>GPA</Text>
            </View>
            <ChevronRight size={18} color={theme.colors.textTertiary} style={styles.chevron} />
          </View>
        </Card>
      </Pressable>
    ),
    [theme, router],
  );

  const listHeader = useMemo(
    () => (
      <View>
        <LinearGradient
          colors={theme.isDark ? ['#3A3670', '#2A2758'] : ['#4F46E5', '#6D28D9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroRow}>
            <GpaRing gpa={cumulative.gpa} maxPoints={maxPoints} size={140} stroke={13} caption={`${cumulative.totalCredits.toFixed(1)} credits`} variant="onDark" />
            <View style={styles.heroText}>
              <Pressable
                onPress={() => {
                  hapticLight();
                  router.push('/degrees');
                }}
                accessibilityRole="button"
                accessibilityLabel={`Active program: ${activeDegree?.name ?? 'None'}. Tap to manage programs.`}
                style={({ pressed }) => [styles.degreeChip, { opacity: pressed ? 0.8 : 1 }]}
              >
                <GraduationCap size={16} color="#FFFFFF" />
                <Text
                  style={[styles.degreeName, { color: '#FFFFFF', fontFamily: theme.fonts.semiBold }]}
                  numberOfLines={2}
                >
                  {activeDegree?.name ?? 'No program yet'}
                </Text>
                <ChevronRight size={14} color="rgba(255, 255, 255, 0.7)" />
              </Pressable>
              <Pressable
                onPress={() => {
                  hapticLight();
                  router.push('/scales');
                }}
                accessibilityRole="button"
                accessibilityLabel={`Grading scale: ${activeScale.name}. Tap to change.`}
                style={({ pressed }) => [styles.scaleChip, { opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={[styles.scaleName, { color: '#FFFFFF', fontFamily: theme.fonts.medium }]} numberOfLines={1}>
                  {activeScale.name}
                </Text>
              </Pressable>
              <View style={styles.statRow}>
                <View style={styles.heroStat}>
                  <Text style={[styles.heroStatValue, { color: '#FFFFFF', fontFamily: theme.fonts.bold }]}>
                    {String(semesterSummaries.length)}
                  </Text>
                  <Text style={[styles.heroStatLabel, { color: 'rgba(255, 255, 255, 0.72)', fontFamily: theme.fonts.medium }]}>
                    {semesterSummaries.length === 1 ? 'Semester' : 'Semesters'}
                  </Text>
                </View>
                <View style={styles.heroStatDivider} />
                <View style={styles.heroStat}>
                  <Text style={[styles.heroStatValue, { color: '#FFFFFF', fontFamily: theme.fonts.bold }]}>
                    {String(courseCount)}
                  </Text>
                  <Text style={[styles.heroStatLabel, { color: 'rgba(255, 255, 255, 0.72)', fontFamily: theme.fonts.medium }]}>
                    {courseCount === 1 ? 'Course' : 'Courses'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => {
                void onExportPdf();
              }}
              disabled={exporting || semesterSummaries.length === 0}
              accessibilityRole="button"
              accessibilityLabel="Export transcript as PDF"
              accessibilityState={{ disabled: exporting || semesterSummaries.length === 0, busy: exporting }}
              style={({ pressed }) => [
                styles.heroBtnGhost,
                { opacity: exporting || semesterSummaries.length === 0 ? 0.5 : pressed ? 0.8 : 1 },
              ]}
            >
              <FileDown size={16} color="#FFFFFF" />
              <Text style={[styles.heroBtnGhostText, { fontFamily: theme.fonts.semiBold }]}>
                {exporting ? 'Exporting…' : 'Export PDF'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                hapticMedium();
                router.push('/semester/new');
              }}
              disabled={!activeDegree}
              accessibilityRole="button"
              accessibilityLabel="Add a new semester"
              accessibilityState={{ disabled: !activeDegree }}
              style={({ pressed }) => [
                styles.heroBtnPrimary,
                theme.shadows.float,
                { opacity: !activeDegree ? 0.5 : pressed ? 0.9 : 1 },
              ]}
            >
              <Plus size={17} color={theme.colors.accent} />
              <Text style={[styles.heroBtnPrimaryText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>
                Add Semester
              </Text>
            </Pressable>
          </View>
        </LinearGradient>
        {semesterSummaries.length > 0 ? <SectionTitle title="Semesters" /> : null}
      </View>
    ),
    [theme, cumulative.gpa, cumulative.totalCredits, activeDegree?.name, activeScale.name, maxPoints, semesterSummaries.length, courseCount, exporting, onExportPdf, router],
  );

  if (!activeDegree || semesterSummaries.length === 0) {
    return (
      <Screen>
        <Header title="PakiGPA" subtitle="The smartest CGPA calculator" noBack />
        <EmptyState
          icon={<GraduationCap size={34} color={theme.colors.accent} />}
          title={activeDegree ? 'No semesters yet' : 'Welcome to PakiGPA'}
          message={
            activeDegree
              ? 'Add your first semester, drop in your courses with credit hours and grades, and your CGPA builds itself.'
              : 'Create a degree program to start tracking your semester and cumulative GPA.'
          }
          action={
            <Button
              label={activeDegree ? 'Add your first semester' : 'Set up your degree'}
              size="lg"
              onPress={() => {
                hapticLight();
                if (activeDegree) router.push('/semester/new');
                else router.push('/degrees');
              }}
              icon={<Plus size={18} color={theme.colors.accentOn} />}
            />
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="PakiGPA" subtitle={activeDegree.name} noBack />
      <FlatList
        data={listData}
        keyExtractor={(item) => item.semester.id}
        renderItem={renderSemester}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  hero: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 4,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  heroText: {
    flex: 1,
    gap: 12,
  },
  degreeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  degreeName: {
    fontSize: 16,
    lineHeight: 21,
    flexShrink: 1,
  },
  scaleChip: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  scaleName: {
    fontSize: 12,
  },
  heroStat: {
    alignItems: 'flex-start',
  },
  heroStatValue: {
    fontSize: 20,
    lineHeight: 25,
  },
  heroStatLabel: {
    fontSize: 11,
    marginTop: 1,
  },
  heroStatDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  heroBtnGhost: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  heroBtnGhostText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  heroBtnPrimary: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  heroBtnPrimaryText: {
    fontSize: 14,
  },
  semesterCardWrapper: {
    marginBottom: 10,
  },
  semesterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  semesterInfo: {
    flex: 1,
  },
  semesterNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  semesterName: {
    fontSize: 16,
    flexShrink: 1,
  },
  semesterTerm: {
    fontSize: 12,
    marginTop: 1,
  },
  semesterMeta: {
    fontSize: 12,
    marginTop: 6,
  },
  semesterGpa: {
    alignItems: 'flex-end',
    marginRight: 8,
  },
  gpaValue: {
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  gpaLabel: {
    fontSize: 10,
    marginTop: 1,
  },
  chevron: {},
});
