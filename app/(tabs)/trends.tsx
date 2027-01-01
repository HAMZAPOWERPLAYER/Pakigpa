import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { LineChart as LineChartIcon } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card, SectionTitle, StatChip } from '@/ui/components/Card';
import { TrendChart } from '@/ui/components/TrendChart';
import { EmptyState } from '@/ui/components/EmptyState';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { formatGpa, scaleMaxPoints } from '@/lib/calculator';
import { gpaTone } from '@/lib/gpaTone';
import { TermBadge } from '@/ui/components/TermBadge';
import type { SemesterSummary } from '@/types';

export default function TrendsScreen() {
  const theme = useTheme();
  const { activeDegree, activeScale, semesterSummaries, cumulative } = useApp();
  const maxPoints = useMemo(() => scaleMaxPoints(activeScale), [activeScale]);

  const chartPoints = useMemo(() => {
    return semesterSummaries
      .filter((s): s is SemesterSummary & { readonly gpa: number } => s.gpa !== null)
      .map((s) => [s.semester.name, s.gpa] as const);
  }, [semesterSummaries]);

  const best = useMemo(() => {
    const graded = semesterSummaries.filter((s) => s.gpa !== null);
    if (graded.length === 0) return null;
    return graded.reduce((bestS, s) => ((s.gpa ?? 0) > (bestS.gpa ?? 0) ? s : bestS), graded[0] as (typeof graded)[number]);
  }, [semesterSummaries]);

  if (!activeDegree || chartPoints.length === 0) {
    return (
      <Screen>
        <Header title="Trends" noBack />
        <EmptyState
          icon={<LineChartIcon size={34} color={theme.colors.accent} />}
          title="No GPA history yet"
          message={
            activeDegree
              ? 'Once your semesters have graded courses, your GPA progression appears here.'
              : 'Create a program and add graded semesters to see your progression.'
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="Trends" subtitle={activeDegree.name} noBack />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card accessibilityLabel={`Cumulative GPA ${formatGpa(cumulative.gpa)} over ${cumulative.totalCredits} credits`}>
          <View style={styles.statRow}>
            <StatChip label="CGPA" value={formatGpa(cumulative.gpa)} tone="accent" />
            <StatChip label="Credits" value={cumulative.totalCredits.toFixed(1)} />
            <StatChip label="Best" value={best ? formatGpa(best.gpa) : '—'} tone="success" />
          </View>
        </Card>

        <SectionTitle title="GPA progression" />
        <Card elevated>
          <TrendChart points={chartPoints} maxPoints={maxPoints} />
        </Card>

        <SectionTitle title="Semester breakdown" />
        {semesterSummaries.map((s) => (
          <Card key={s.semester.id} style={styles.breakdownCard} elevated>
            <View style={styles.breakdownRow}>
              <View style={styles.breakdownInfo}>
                <View style={styles.breakdownNameRow}>
                  <Text style={[styles.breakdownName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                    {s.semester.name}
                  </Text>
                  {s.semester.term ? <TermBadge term={s.semester.term} /> : null}
                </View>
                <Text style={[styles.breakdownMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                  {s.credits.toFixed(2)} credits · {s.courses.length} courses
                </Text>
              </View>
              <Text
                style={[
                  styles.breakdownGpa,
                  {
                    color: s.gpa === null ? theme.colors.textTertiary : theme.colors[gpaTone(s.gpa, maxPoints)],
                    fontFamily: theme.fonts.bold,
                  },
                ]}
              >
                {formatGpa(s.gpa)}
              </Text>
            </View>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  statRow: {
    flexDirection: 'row',
    gap: 10,
  },
  breakdownCard: {
    marginBottom: 10,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breakdownInfo: {
    flex: 1,
  },
  breakdownName: {
    fontSize: 15,
  },
  breakdownNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  breakdownMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  breakdownGpa: {
    fontSize: 20,
    fontVariant: ['tabular-nums'],
  },
});
