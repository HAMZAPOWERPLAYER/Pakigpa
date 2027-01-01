import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Plus, Target, Trash2, TrendingUp } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card, SectionTitle, StatChip } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { TextField } from '@/ui/components/TextField';
import { GradePicker } from '@/ui/components/GradePicker';
import { EmptyState } from '@/ui/components/EmptyState';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import {
  completedTotals,
  findGradeByLetter,
  formatGpa,
  planTarget,
  projectCgpa,
  scaleMaxPoints,
} from '@/lib/calculator';
import { parseCreditHours, parseNumber } from '@/lib/validation';
import { hapticLight } from '@/lib/haptics';

interface ScenarioRow {
  readonly id: string;
  creditHoursText: string;
  creditError: string | null;
  letter: string | null;
}

let rowSeq = 0;
const makeRow = (): ScenarioRow => {
  rowSeq += 1;
  return { id: `row-${Date.now()}-${rowSeq}`, creditHoursText: '', creditError: null, letter: null };
};

export default function PlannerScreen() {
  const theme = useTheme();
  const app = useApp();
  const { activeDegree, activeScale, semesterSummaries } = app;

  const [rows, setRows] = useState<ScenarioRow[]>([makeRow()]);
  const [targetText, setTargetText] = useState('');
  const [remainingText, setRemainingText] = useState('');
  const maxPoints = useMemo(() => scaleMaxPoints(activeScale), [activeScale]);

  const completedResolutions = useMemo(
    () => semesterSummaries.flatMap((s) => s.courses),
    [semesterSummaries],
  );
  const completed = useMemo(() => completedTotals(completedResolutions), [completedResolutions]);
  const currentCgpa = useMemo(() => {
    const { gpa } = app.cumulative;
    return gpa;
  }, [app.cumulative]);

  // Rows with invalid input are excluded from the projection but flagged
  // inline — silent ignoring was a bug; now the user sees exactly which
  // row is the problem.
  const { planned, rowErrors } = useMemo(() => {
    const out: { creditHours: number; points: number }[] = [];
    const validity: Record<string, string | null> = {};
    for (const row of rows) {
      const empty = row.creditHoursText.trim().length === 0 && row.letter === null;
      if (empty) {
        validity[row.id] = null;
        continue;
      }
      const credits = parseCreditHours(row.creditHoursText);
      if (!credits.success) {
        validity[row.id] = credits.error.fieldErrors?.creditHours ?? 'Enter valid credit hours';
        continue;
      }
      const grade = row.letter ? findGradeByLetter(activeScale, row.letter) : null;
      if (!grade) {
        validity[row.id] = 'Pick an expected grade';
        continue;
      }
      validity[row.id] = null;
      out.push({ creditHours: credits.data, points: grade.points });
    }
    return { planned: out, rowErrors: validity };
  }, [rows, activeScale]);

  const projected = useMemo(
    () => projectCgpa({ completed: completedResolutions, planned, maxPoints }),
    [completedResolutions, planned, maxPoints],
  );

  // Delta vs current CGPA (the Stitch design's "+0.14 from current" pill).
  const delta = useMemo(() => {
    if (projected === null || currentCgpa === null) return null;
    return Math.round((projected - currentCgpa) * 100) / 100;
  }, [projected, currentCgpa]);

  const targetInfo = useMemo(() => {
    const target = parseNumber(targetText);
    const remaining = parseNumber(remainingText);
    if (target === null || remaining === null || remaining <= 0) return null;
    return planTarget(completed.points, completed.credits, remaining, target, maxPoints);
  }, [targetText, remainingText, completed, maxPoints]);

  const updateRow = useCallback((id: string, patch: Partial<ScenarioRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  if (!activeDegree) {
    return (
      <Screen>
        <Header title="What-if Planner" noBack />
        <EmptyState
          icon={<TrendingUp size={34} color={theme.colors.accent} />}
          title="No program selected"
          message="Create a degree program first, then project your CGPA here."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="What-if Planner" subtitle={`Projection for ${activeDegree.name}`} noBack />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card accessibilityLabel={`Current standing: CGPA ${formatGpa(currentCgpa)} over ${completed.credits} graded credits`}>
          <Text style={[styles.cardTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Current standing
          </Text>
          <View style={styles.statRow}>
            <StatChip label="CGPA" value={formatGpa(currentCgpa)} tone="accent" />
            <StatChip label="Graded credits" value={completed.credits.toFixed(1)} />
          </View>
        </Card>

        <SectionTitle title="Planned courses" />
        <Card>
          <Text style={[styles.helper, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
            Add the courses you still have ahead, with expected grades, and see where your CGPA lands.
          </Text>
          {rows.map((row, index) => (
            <View key={row.id} style={styles.planRow}>
              <Text style={[styles.rowIndex, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
                {index + 1}
              </Text>
              <View style={styles.planFields}>
                <TextField
                  label="Credit hours"
                  keyboardType="decimal-pad"
                  value={row.creditHoursText}
                  onChangeText={(t) => updateRow(row.id, { creditHoursText: t, creditError: null })}
                  error={rowErrors[row.id] ?? row.creditError}
                  placeholder="e.g. 3"
                  accessibilityLabel={`Planned course ${index + 1} credit hours`}
                  style={styles.creditInput}
                />
                <View style={styles.pickerWrap}>
                  <GradePicker
                    scale={activeScale}
                    value={row.letter}
                    onChange={(letter) => updateRow(row.id, { letter })}
                    label="Expected grade"
                  />
                </View>
              </View>
              <Pressable
                onPress={() => {
                  hapticLight();
                  setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== row.id) : prev));
                }}
                accessibilityRole="button"
                accessibilityLabel={`Remove planned course ${index + 1}`}
                style={styles.removeButton}
                hitSlop={6}
              >
                <Trash2 size={18} color={theme.colors.danger} />
              </Pressable>
            </View>
          ))}
          <Button
            label="Add another course"
            variant="ghost"
            onPress={() => {
              hapticLight();
              setRows((prev) => [...prev, makeRow()]);
            }}
            icon={<Plus size={16} color={theme.colors.textPrimary} />}
          />
        </Card>

        <SectionTitle title="Projection" />
        <Card accessibilityLabel={`Projected CGPA ${formatGpa(projected)}`}>
          <View style={styles.projectionRow}>
            <TrendingUp size={22} color={delta !== null && delta < 0 ? theme.colors.warning : theme.colors.secondary} />
            <Text style={[styles.projectionValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
              {formatGpa(projected)}
            </Text>
            <Text style={[styles.projectionCaption, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
              projected CGPA
            </Text>
          </View>
          {delta !== null && planned.length > 0 ? (
            <View
              style={[
                styles.deltaPill,
                {
                  backgroundColor: delta >= 0 ? theme.colors.successSoft : theme.colors.warningSoft,
                  alignSelf: 'flex-start',
                },
              ]}
            >
              <Text
                style={[
                  styles.deltaText,
                  {
                    color: delta >= 0 ? theme.colors.success : theme.colors.warning,
                    fontFamily: theme.fonts.semiBold,
                  },
                ]}
              >
                {delta >= 0 ? '↑' : '↓'} {delta >= 0 ? '+' : ''}
                {delta.toFixed(2)} from current
              </Text>
            </View>
          ) : null}
          <Text style={[styles.helper, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
            Based on {completed.credits.toFixed(1)} graded credits plus {planned.length} planned{' '}
            {planned.length === 1 ? 'course' : 'courses'} from your entries above.
          </Text>
        </Card>

        <SectionTitle title="Target finder" />
        <Card>
          <View style={styles.targetRow}>
            <View style={styles.targetField}>
              <TextField
                label="Target CGPA"
                keyboardType="decimal-pad"
                value={targetText}
                onChangeText={setTargetText}
                placeholder={`e.g. ${(maxPoints - 0.5).toFixed(1)}`}
                accessibilityLabel="Target CGPA"
              />
            </View>
            <View style={styles.targetField}>
              <TextField
                label="Remaining credits"
                keyboardType="decimal-pad"
                value={remainingText}
                onChangeText={setRemainingText}
                placeholder="e.g. 36"
                accessibilityLabel="Remaining credit hours"
              />
            </View>
          </View>
          {targetInfo ? (
            <View style={styles.targetResult}>
              <Target size={18} color={theme.colors.accent} />
              <Text style={[styles.targetText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                {targetInfo.kind === 'achieved'
                  ? 'Target already within reach — any passing performance keeps you there.'
                  : targetInfo.kind === 'impossible'
                    ? `Not reachable — that target needs more than a perfect ${maxPoints.toFixed(1)} across your remaining credits.`
                    : `You need an average of ${targetInfo.needed.toFixed(2)} across your remaining credits.`}
              </Text>
            </View>
          ) : (
            <Text style={[styles.helper, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
              Enter a target and your remaining credits to see the average you need.
            </Text>
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  cardTitle: {
    fontSize: 16,
    marginBottom: 12,
  },
  statRow: {
    flexDirection: 'row',
    gap: 10,
  },
  helper: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 10,
  },
  rowIndex: {
    fontSize: 13,
    marginRight: 10,
    marginBottom: 16,
    width: 14,
  },
  planFields: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  creditInput: {
    flex: 1,
  },
  pickerWrap: {
    flex: 1.4,
  },
  removeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  projectionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  projectionValue: {
    fontSize: 34,
    lineHeight: 40,
  },
  projectionCaption: {
    fontSize: 13,
  },
  deltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 10,
  },
  deltaText: {
    fontSize: 13,
  },
  targetRow: {
    flexDirection: 'row',
    gap: 10,
  },
  targetField: {
    flex: 1,
  },
  targetResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  targetText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});
