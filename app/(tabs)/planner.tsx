import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Info,
  Plus,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { TextField } from '@/ui/components/TextField';
import { GradePicker } from '@/ui/components/GradePicker';
import { EmptyState } from '@/ui/components/EmptyState';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import {
  completedTotals,
  formatGpa,
  planTarget,
  projectCgpa,
  scaleMaxPoints,
} from '@/lib/calculator';
import { parseNumber } from '@/lib/validation';
import { hapticLight } from '@/lib/haptics';
import { gpaTone } from '@/lib/gpaTone';
import {
  formatScaleMax,
  plannerProjectionSummary,
  resolvePlannerRows,
  targetInputHint,
  targetInputsValid,
} from '@/lib/part5PlannerTrends';
import { formatSignedDelta, part5Tokens, pluralize, scaleRangeLabel, toneStatus } from '@/lib/part5Ui';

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
  const tokens = part5Tokens(theme);
  const router = useRouter();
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

  // Row validation + projection inputs live in the pure Part 5 helper; the
  // parsing rules, grade lookup and exclusion semantics are unchanged.
  const { planned, errors: rowErrors, validCount } = useMemo(
    () => resolvePlannerRows(rows, activeScale),
    [rows, activeScale],
  );

  const projected = useMemo(
    () => projectCgpa({ completed: completedResolutions, planned, maxPoints }),
    [completedResolutions, planned, maxPoints],
  );

  // Delta vs current CGPA (the design's "+0.14 from current" pill).
  const delta = useMemo(() => {
    if (projected === null || currentCgpa === null) return null;
    return Math.round((projected - currentCgpa) * 100) / 100;
  }, [projected, currentCgpa]);

  const plannedCredits = useMemo(
    () => Math.round(planned.reduce((sum, row) => sum + row.creditHours, 0) * 100) / 100,
    [planned],
  );

  const targetInfo = useMemo(() => {
    const target = parseNumber(targetText);
    const remaining = parseNumber(remainingText);
    if (target === null || remaining === null || remaining <= 0) return null;
    return planTarget(completed.points, completed.credits, remaining, target, maxPoints);
  }, [targetText, remainingText, completed, maxPoints]);

  const targetHint = useMemo(
    () => targetInputHint(targetText, remainingText, maxPoints),
    [targetText, remainingText, maxPoints],
  );
  const targetFieldsValid = useMemo(
    () => targetInputsValid(targetText, remainingText, maxPoints),
    [targetText, remainingText, maxPoints],
  );

  const updateRow = useCallback((id: string, patch: Partial<ScenarioRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const heroSummary = useMemo(
    () =>
      plannerProjectionSummary({
        projected,
        currentCgpa,
        delta,
        plannedCount: validCount,
        plannedCredits,
        completedCredits: completed.credits,
        maxPoints,
      }),
    [projected, currentCgpa, delta, validCount, plannedCredits, completed.credits, maxPoints],
  );

  if (!activeDegree) {
    return (
      <Screen>
        <Header title="What-if Planner" noBack />
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={<TrendingUp size={34} color={theme.colors.accent} />}
            title="No program selected"
            message="Create a degree program first, then project your CGPA with planned courses and the target finder."
            action={
              <Button
                label="Create a program"
                size="lg"
                onPress={() => {
                  hapticLight();
                  router.push('/degrees');
                }}
                icon={<Plus size={17} color={theme.colors.accentOn} />}
              />
            }
          />
        </View>
      </Screen>
    );
  }

  const currentTone = currentCgpa === null ? null : gpaTone(currentCgpa, maxPoints);
  const currentStatus = currentTone ? toneStatus(currentTone) : null;
  const heroFillPct =
    projected === null ? 0 : Math.max(0, Math.min(1, projected / maxPoints)) * 100;
  const currentFillPct =
    currentCgpa === null ? 0 : Math.max(0, Math.min(1, currentCgpa / maxPoints)) * 100;

  return (
    <Screen>
      <Header title="What-if Planner" subtitle={`Projection for ${activeDegree.name}`} noBack />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* Dominant projection hero */}
        <LinearGradient
          colors={[tokens.gradientStart, tokens.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
          accessible
          accessibilityRole="summary"
          accessibilityLabel={heroSummary}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroIconTile}>
              <TrendingUp size={18} color={tokens.onGradient} />
            </View>
            <Text style={[styles.heroOverline, { color: tokens.onGradientMuted, fontFamily: theme.fonts.semiBold }]}>
              PROJECTED CGPA
            </Text>
            <View style={styles.heroScalePill}>
              <Text style={[styles.heroScaleText, { color: tokens.onGradient, fontFamily: theme.fonts.medium }]}>
                Scale {scaleRangeLabel(maxPoints)}
              </Text>
            </View>
          </View>

          <View style={styles.heroValueRow}>
            <Text
              style={[styles.heroValue, { color: tokens.onGradient, fontFamily: theme.fonts.bold }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatGpa(projected)}
            </Text>
            <Text style={[styles.heroValueCaption, { color: tokens.onGradientMuted, fontFamily: theme.fonts.medium }]}>
              {projected === null ? 'add courses below' : 'after planned courses'}
            </Text>
          </View>

          <View style={[styles.heroTrack, { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
            <View
              style={[styles.heroFill, { width: `${heroFillPct}%`, backgroundColor: tokens.onGradient }]}
            />
          </View>

          {delta !== null && validCount > 0 ? (
            <View style={styles.heroDeltaRow}>
              <View style={[styles.heroDeltaPill, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                {delta >= 0 ? (
                  <ArrowUp size={14} color={tokens.onGradient} />
                ) : (
                  <ArrowDown size={14} color={tokens.onGradient} />
                )}
                <Text style={[styles.heroDeltaText, { color: tokens.onGradient, fontFamily: theme.fonts.semiBold }]}>
                  {formatSignedDelta(delta)} vs current {formatGpa(currentCgpa)}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={[styles.heroHint, { color: tokens.onGradientMuted, fontFamily: theme.fonts.regular }]}>
              Add planned courses with expected grades to see how your CGPA could move.
            </Text>
          )}

          <Text style={[styles.heroBasis, { color: tokens.onGradientMuted, fontFamily: theme.fonts.regular }]}>
            {`${completed.credits.toFixed(1)} completed credits · ${pluralize(validCount, 'planned course')}${
              plannedCredits > 0 ? ` · ${plannedCredits.toFixed(1)} planned credits` : ''
            }`}
          </Text>
        </LinearGradient>

        {/* Current standing */}
        <Card style={styles.sectionCard} accessibilityLabel={`Current standing: CGPA ${formatGpa(currentCgpa)} over ${completed.credits} graded credits`}>
          <View style={styles.cardHeadingRow}>
            <View style={[styles.headingIcon, { backgroundColor: theme.colors.accentSoft }]}>
              <BookOpen size={16} color={theme.colors.accent} />
            </View>
            <View style={styles.headingTextWrap}>
              <Text style={[styles.cardHeading, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                Current standing
              </Text>
              <Text style={[styles.cardSubheading, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                From grades already saved in this program
              </Text>
            </View>
          </View>

          <View style={styles.statGrid}>
            <View style={[styles.statTile, { backgroundColor: tokens.surfaceMuted }]}>
              <Text style={[styles.statValue, { color: currentTone ? theme.colors[currentTone] : theme.colors.textPrimary, fontFamily: theme.fonts.bold }]} numberOfLines={1} adjustsFontSizeToFit>
                {formatGpa(currentCgpa)}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                Current CGPA
              </Text>
            </View>
            <View style={[styles.statTile, { backgroundColor: tokens.surfaceMuted }]}>
              <Text style={[styles.statValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]} numberOfLines={1} adjustsFontSizeToFit>
                {completed.credits.toFixed(1)}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                Graded credits
              </Text>
            </View>
            <View style={[styles.statTile, { backgroundColor: tokens.surfaceMuted }]}>
              <Text style={[styles.statValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]} numberOfLines={1} adjustsFontSizeToFit>
                {formatScaleMax(maxPoints)}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                Scale maximum
              </Text>
            </View>
          </View>

          {currentCgpa !== null && currentStatus ? (
            <View style={styles.standingBarBlock}>
              <View style={[styles.track, { backgroundColor: tokens.track }]}>
                <View
                  style={[
                    styles.fill,
                    { width: `${currentFillPct}%`, backgroundColor: theme.colors[gpaTone(currentCgpa, maxPoints)] },
                  ]}
                />
              </View>
              <View style={styles.standingMetaRow}>
                <Text style={[styles.statusText, { color: theme.colors[gpaTone(currentCgpa, maxPoints)], fontFamily: theme.fonts.semiBold }]}>
                  {currentStatus.label}
                </Text>
                <Text style={[styles.standingScaleText, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                  {scaleRangeLabel(maxPoints)} scale
                </Text>
              </View>
            </View>
          ) : (
            <Text style={[styles.inlineNote, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              No graded courses yet — your current CGPA appears after you save graded courses.
            </Text>
          )}
        </Card>

        {/* Planned courses */}
        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Planned courses
          </Text>
          <View style={[styles.countPill, { backgroundColor: theme.colors.accentSoft }]}>
            <Text style={[styles.countPillText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>
              {rows.length}
            </Text>
          </View>
        </View>

        <View style={styles.rowsStack}>
          <Text style={[styles.sectionHelper, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
            Add the courses you still have ahead with their credit hours and expected grades. Rows with missing or invalid entries are excluded from the projection and flagged below.
          </Text>

          {rows.map((row, index) => {
            const errors = rowErrors[row.id] ?? { credit: null, grade: null };
            const hasError = errors.credit !== null || errors.grade !== null;
            return (
              <View
                key={row.id}
                style={[
                  styles.rowCard,
                  {
                    backgroundColor: tokens.surfaceMuted,
                    borderColor: hasError ? theme.colors.dangerSoft : tokens.borderStrong,
                  },
                ]}
              >
                <View style={styles.rowHeader}>
                  <View style={[styles.indexBadge, { backgroundColor: theme.colors.accent }]}>
                    <Text style={[styles.indexText, { color: theme.colors.accentOn, fontFamily: theme.fonts.bold }]}>
                      {index + 1}
                    </Text>
                  </View>
                  <Text
                    style={[styles.rowTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                    numberOfLines={1}
                  >
                    Course {index + 1}
                  </Text>
                  {hasError ? (
                    <View
                      style={[styles.attentionPill, { backgroundColor: theme.colors.dangerSoft }]}
                      accessible
                      accessibilityRole="text"
                      accessibilityLabel="This course row has an invalid or missing entry"
                    >
                      <AlertTriangle size={13} color={theme.colors.danger} />
                    </View>
                  ) : null}
                  <View style={styles.rowHeaderSpacer} />
                  <Pressable
                    onPress={() => {
                      hapticLight();
                      setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== row.id) : prev));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove planned course ${index + 1}`}
                    accessibilityHint="Deletes this planned course row"
                    style={({ pressed }) => [
                      styles.removeButton,
                      { backgroundColor: theme.colors.dangerSoft, opacity: pressed ? 0.7 : 1 },
                    ]}
                    hitSlop={4}
                  >
                    <Trash2 size={18} color={theme.colors.danger} />
                  </Pressable>
                </View>

                <View style={styles.fieldsRow}>
                  <View style={styles.fieldCredit}>
                    <TextField
                      label="Credit hours"
                      keyboardType="decimal-pad"
                      value={row.creditHoursText}
                      onChangeText={(t) => updateRow(row.id, { creditHoursText: t, creditError: null })}
                      error={errors.credit}
                      placeholder="e.g. 3"
                      accessibilityLabel={`Planned course ${index + 1} credit hours`}
                      returnKeyType="next"
                    />
                  </View>
                  <View style={styles.fieldGrade}>
                    <GradePicker
                      scale={activeScale}
                      value={row.letter}
                      onChange={(letter) => updateRow(row.id, { letter })}
                      label="Expected grade"
                      error={errors.grade}
                    />
                  </View>
                </View>
              </View>
            );
          })}

          <Button
            label="Add another course"
            variant="secondary"
            size="lg"
            onPress={() => {
              hapticLight();
              setRows((prev) => [...prev, makeRow()]);
            }}
            icon={<Plus size={17} color={theme.colors.accent} />}
            accessibilityLabel="Add another planned course row"
          />
        </View>

        {/* Target finder */}
        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Target finder
          </Text>
        </View>
        <Card style={styles.sectionCard}>
          <View style={styles.cardHeadingRow}>
            <View style={[styles.headingIcon, { backgroundColor: theme.colors.accentSoft }]}>
              <Target size={16} color={theme.colors.accent} />
            </View>
            <View style={styles.headingTextWrap}>
              <Text style={[styles.cardHeading, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                What average do you need?
              </Text>
              <Text style={[styles.cardSubheading, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                Uses your {completed.credits.toFixed(1)} graded credits and the active {scaleRangeLabel(maxPoints)} scale
              </Text>
            </View>
          </View>

          <View style={styles.targetFieldsRow}>
            <View style={styles.targetField}>
              <TextField
                label="Target CGPA"
                keyboardType="decimal-pad"
                value={targetText}
                onChangeText={setTargetText}
                placeholder={`e.g. ${(maxPoints - 0.5).toFixed(1)}`}
                accessibilityLabel="Target CGPA"
                helper={`0.00 – ${formatScaleMax(maxPoints)}`}
                returnKeyType="next"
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
                helper="Credits still to take"
              />
            </View>
          </View>

          {targetInfo ? (
            <View
              style={[
                styles.resultBanner,
                {
                  backgroundColor:
                    targetInfo.kind === 'achieved'
                      ? theme.colors.successSoft
                      : targetInfo.kind === 'impossible'
                        ? theme.colors.warningSoft
                        : theme.colors.accentSoft,
                },
              ]}
              accessibilityRole="text"
              accessibilityLabel={
                targetInfo.kind === 'achieved'
                  ? 'Target already achieved with your current standing'
                  : targetInfo.kind === 'impossible'
                    ? `Target not reachable: it would require more than a perfect ${maxPoints.toFixed(1)} average`
                    : `Required average ${targetInfo.needed.toFixed(2)} across remaining credits`
              }
            >
              <View
                style={[
                  styles.resultIcon,
                  {
                    backgroundColor:
                      targetInfo.kind === 'achieved'
                        ? theme.colors.success
                        : targetInfo.kind === 'impossible'
                          ? theme.colors.warning
                          : theme.colors.accent,
                  },
                ]}
              >
                {targetInfo.kind === 'achieved' ? (
                  <Check size={16} color={theme.colors.card} />
                ) : targetInfo.kind === 'impossible' ? (
                  <AlertTriangle size={16} color={theme.colors.card} />
                ) : (
                  <Target size={16} color={theme.colors.accentOn} />
                )}
              </View>
              <Text style={[styles.resultText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                {targetInfo.kind === 'achieved'
                  ? 'Target already within reach — any passing performance keeps you there.'
                  : targetInfo.kind === 'impossible'
                    ? `Not reachable — that target needs more than a perfect ${maxPoints.toFixed(1)} across your remaining credits.`
                    : `You need an average of ${targetInfo.needed.toFixed(2)} across your remaining credits.`}
              </Text>
            </View>
          ) : targetHint ? (
            <View style={[styles.resultBanner, { backgroundColor: theme.colors.warningSoft }]} accessibilityRole="alert">
              <AlertTriangle size={18} color={theme.colors.warning} style={styles.bannerIcon} />
              <Text style={[styles.resultText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                {targetHint}
              </Text>
            </View>
          ) : targetFieldsValid && completed.credits <= 0 ? (
            <View style={[styles.resultBanner, { backgroundColor: tokens.surfaceMuted }]}>
              <Info size={18} color={theme.colors.accent} style={styles.bannerIcon} />
              <Text style={[styles.resultText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                Add graded courses first — the finder calculates from your completed CGPA and credits.
              </Text>
            </View>
          ) : (
            <Text style={[styles.targetDefault, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              Enter a target CGPA and your remaining credit hours to see the average you need.
            </Text>
          )}
        </Card>

        <Text style={[styles.disclaimer, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
          Projections are estimates from the grades and credits you enter here. They never modify your saved semesters or courses.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 36,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  hero: {
    borderRadius: 24,
    padding: 20,
    marginTop: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroIconTile: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroOverline: {
    fontSize: 11,
    letterSpacing: 1.2,
    flex: 1,
  },
  heroScalePill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroScaleText: {
    fontSize: 11,
  },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 14,
  },
  heroValue: {
    fontSize: 54,
    lineHeight: 60,
    fontVariant: ['tabular-nums'],
  },
  heroValueCaption: {
    fontSize: 13,
    paddingBottom: 10,
    flexShrink: 1,
  },
  heroTrack: {
    height: 8,
    borderRadius: 999,
    marginTop: 14,
    overflow: 'hidden',
  },
  heroFill: {
    height: 8,
    borderRadius: 999,
  },
  heroDeltaRow: {
    marginTop: 14,
  },
  heroDeltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  heroDeltaText: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  heroHint: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
  },
  heroBasis: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
  sectionCard: {
    marginTop: 14,
  },
  cardHeadingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  headingIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingTextWrap: {
    flex: 1,
  },
  cardHeading: {
    fontSize: 16,
    lineHeight: 22,
  },
  cardSubheading: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  statGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statTile: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    minWidth: 0,
  },
  statValue: {
    fontSize: 20,
    lineHeight: 26,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 4,
    textAlign: 'center',
  },
  standingBarBlock: {
    marginTop: 14,
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: 8,
    borderRadius: 999,
  },
  standingMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 8,
  },
  statusText: {
    fontSize: 13,
  },
  standingScaleText: {
    fontSize: 12,
  },
  inlineNote: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 23,
    flexShrink: 1,
  },
  countPill: {
    minWidth: 24,
    height: 22,
    borderRadius: 999,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontSize: 12,
  },
  rowsStack: {
    gap: 12,
  },
  sectionHelper: {
    fontSize: 13,
    lineHeight: 19,
    paddingHorizontal: 2,
  },
  rowCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  indexBadge: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    fontSize: 13,
  },
  rowTitle: {
    fontSize: 14,
    flexShrink: 1,
  },
  attentionPill: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowHeaderSpacer: {
    flex: 1,
  },
  removeButton: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  fieldCredit: {
    flex: 1,
    minWidth: 0,
  },
  fieldGrade: {
    flex: 1.15,
    minWidth: 0,
  },
  targetFieldsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  targetField: {
    flex: 1,
    minWidth: 0,
  },
  resultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    padding: 14,
    marginTop: 4,
  },
  resultIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerIcon: {
    flexShrink: 0,
  },
  resultText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
  },
  targetDefault: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  disclaimer: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 20,
    paddingHorizontal: 12,
  },
});
