import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Info,
  LineChart as LineChartIcon,
  Minus,
  Star,
  TrendingUp,
} from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { TrendChart } from '@/ui/components/TrendChart';
import { EmptyState } from '@/ui/components/EmptyState';
import { TermBadge } from '@/ui/components/TermBadge';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { formatGpa, scaleMaxPoints } from '@/lib/calculator';
import { gpaTone } from '@/lib/gpaTone';
import { buildTrendInsights } from '@/lib/part5PlannerTrends';
import { formatSignedDelta, part5Tokens, pluralize, scaleRangeLabel, toneStatus } from '@/lib/part5Ui';
import type { SemesterSummary } from '@/types';

export default function TrendsScreen() {
  const theme = useTheme();
  const tokens = part5Tokens(theme);
  const { activeDegree, activeScale, semesterSummaries, cumulative } = useApp();
  const maxPoints = useMemo(() => scaleMaxPoints(activeScale), [activeScale]);

  // All derivation lives in the pure, tested helper; chartPoints are the
  // same [name, gpa] tuples the previous screen passed to TrendChart.
  const insights = useMemo(
    () => buildTrendInsights(semesterSummaries, maxPoints, activeDegree?.totalCredits ?? null),
    [semesterSummaries, maxPoints, activeDegree?.totalCredits],
  );

  if (!activeDegree || insights.chartPoints.length === 0) {
    return (
      <Screen>
        <Header title="Trends" noBack />
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={<LineChartIcon size={34} color={theme.colors.accent} />}
            title="No GPA history yet"
            message={
              activeDegree
                ? 'Once your semesters have graded courses, your GPA progression appears here.'
                : 'Create a program and add graded semesters to see your progression.'
            }
          />
        </View>
      </Screen>
    );
  }

  const cgpaTone = cumulative.gpa === null ? null : gpaTone(cumulative.gpa, maxPoints);
  const cgpaStatus = cgpaTone ? toneStatus(cgpaTone) : null;
  const cgpaFillPct =
    cumulative.gpa === null ? 0 : Math.max(0, Math.min(1, cumulative.gpa / maxPoints)) * 100;
  const progressPct =
    insights.creditProgress === null ? 0 : Math.round(insights.creditProgress * 100);

  return (
    <Screen>
      <Header title="Academic Trends" subtitle={activeDegree.name} noBack />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Dominant CGPA hero */}
        <LinearGradient
          colors={[tokens.gradientStart, tokens.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`Cumulative GPA ${formatGpa(cumulative.gpa)} on a ${scaleRangeLabel(maxPoints)} scale, ${cumulative.totalCredits.toFixed(1)} credits, across ${insights.gradedSemesters} graded semesters.`}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroIconTile}>
              <TrendingUp size={18} color={tokens.onGradient} />
            </View>
            <Text style={[styles.heroOverline, { color: tokens.onGradientMuted, fontFamily: theme.fonts.semiBold }]}>
              CUMULATIVE GPA
            </Text>
            <View style={styles.heroScalePill}>
              <Text style={[styles.heroScaleText, { color: tokens.onGradient, fontFamily: theme.fonts.medium }]}>
                {scaleRangeLabel(maxPoints)}
              </Text>
            </View>
          </View>

          <View style={styles.heroValueRow}>
            <Text
              style={[styles.heroValue, { color: tokens.onGradient, fontFamily: theme.fonts.bold }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatGpa(cumulative.gpa)}
            </Text>
            <View style={styles.heroValueSide}>
              {cgpaStatus ? (
                <View style={styles.heroStatusPill}>
                  <Text style={[styles.heroStatusText, { color: tokens.onGradient, fontFamily: theme.fonts.semiBold }]}>
                    {cgpaStatus.label}
                  </Text>
                </View>
              ) : null}
              <Text style={[styles.heroValueCaption, { color: tokens.onGradientMuted, fontFamily: theme.fonts.medium }]}>
                {cumulative.totalCredits.toFixed(1)} credits earned
              </Text>
            </View>
          </View>

          <View style={[styles.heroTrack, { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
            <View style={[styles.heroFill, { width: `${cgpaFillPct}%`, backgroundColor: tokens.onGradient }]} />
          </View>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStat}>
              <Text style={[styles.heroStatValue, { color: tokens.onGradient, fontFamily: theme.fonts.bold }]} numberOfLines={1} adjustsFontSizeToFit>
                {cumulative.totalCredits.toFixed(0)}
              </Text>
              <Text style={[styles.heroStatLabel, { color: tokens.onGradientMuted, fontFamily: theme.fonts.medium }]}>
                Credits
              </Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStat}>
              <Text style={[styles.heroStatValue, { color: tokens.onGradient, fontFamily: theme.fonts.bold }]} numberOfLines={1} adjustsFontSizeToFit>
                {String(insights.gradedSemesters)}
              </Text>
              <Text style={[styles.heroStatLabel, { color: tokens.onGradientMuted, fontFamily: theme.fonts.medium }]}>
                {insights.gradedSemesters === 1 ? 'Semester' : 'Semesters'}
              </Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStat}>
              <Text style={[styles.heroStatValue, { color: tokens.onGradient, fontFamily: theme.fonts.bold }]} numberOfLines={1} adjustsFontSizeToFit>
                {insights.best ? formatGpa(insights.best.gpa) : '—'}
              </Text>
              <Text style={[styles.heroStatLabel, { color: tokens.onGradientMuted, fontFamily: theme.fonts.medium }]}>
                Best GPA
              </Text>
            </View>
          </View>

          {insights.trendDelta !== null ? (
            <View style={styles.heroDeltaRow}>
              <View style={[styles.heroDeltaPill, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                {insights.trendDelta > 0 ? (
                  <ArrowUp size={14} color={tokens.onGradient} />
                ) : insights.trendDelta < 0 ? (
                  <ArrowDown size={14} color={tokens.onGradient} />
                ) : (
                  <Minus size={14} color={tokens.onGradient} />
                )}
                <Text style={[styles.heroDeltaText, { color: tokens.onGradient, fontFamily: theme.fonts.semiBold }]}>
                  {formatSignedDelta(insights.trendDelta)} since first graded semester
                </Text>
              </View>
            </View>
          ) : null}
        </LinearGradient>

        {/* Chart */}
        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            GPA progression
          </Text>
          <Text style={[styles.sectionMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
            {scaleRangeLabel(maxPoints)} scale
          </Text>
        </View>
        <Card elevated style={styles.chartCard}>
          <TrendChart points={insights.chartPoints} maxPoints={maxPoints} />
        </Card>
        <View style={[styles.summaryCard, { backgroundColor: tokens.surfaceMuted }]}>
          <Info size={16} color={theme.colors.accent} style={styles.summaryIcon} />
          <Text style={[styles.summaryText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]} accessibilityRole="text">
            {insights.summary}
          </Text>
        </View>

        {/* Highlights */}
        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Highlights
          </Text>
        </View>
        <View style={styles.highlightRow}>
          <Card style={styles.highlightCard}>
            <View style={[styles.highlightIcon, { backgroundColor: theme.colors.successSoft }]}>
              <Star size={16} color={theme.colors.success} />
            </View>
            <Text style={[styles.highlightLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
              Best semester
            </Text>
            <Text style={[styles.highlightName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]} numberOfLines={2}>
              {insights.best?.name ?? '—'}
            </Text>
            <Text style={[styles.highlightValue, { color: theme.colors.success, fontFamily: theme.fonts.bold }]}>
              {insights.best ? formatGpa(insights.best.gpa) : '—'}
            </Text>
            <Text style={[styles.highlightMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
              {insights.best ? `${insights.best.credits.toFixed(1)} credits counted` : 'No graded semester'}
            </Text>
          </Card>

          <Card style={styles.highlightCard}>
            <View style={[styles.highlightIcon, { backgroundColor: theme.colors.accentSoft }]}>
              <TrendingUp size={16} color={theme.colors.accent} />
            </View>
            <Text style={[styles.highlightLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
              Latest semester
            </Text>
            <Text style={[styles.highlightName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]} numberOfLines={2}>
              {insights.latest?.name ?? '—'}
            </Text>
            <Text style={[styles.highlightValue, { color: theme.colors.accent, fontFamily: theme.fonts.bold }]}>
              {insights.latest ? formatGpa(insights.latest.gpa) : '—'}
            </Text>
            <Text style={[styles.highlightMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
              {insights.trendDelta === null
                ? 'First graded result'
                : `${formatSignedDelta(insights.trendDelta)} vs first`}
            </Text>
          </Card>
        </View>

        {/* Program credit progress (only when the degree has a saved total) */}
        {insights.creditProgress !== null && activeDegree?.totalCredits ? (
          <>
            <View style={styles.sectionHeading}>
              <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                Program progress
              </Text>
            </View>
            <Card style={styles.progressCard}>
              <View style={styles.progressTopRow}>
                <View style={[styles.headingIcon, { backgroundColor: theme.colors.accentSoft }]}>
                  <BookOpen size={16} color={theme.colors.accent} />
                </View>
                <View style={styles.headingTextWrap}>
                  <Text style={[styles.cardHeading, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                    {insights.gradedCredits.toFixed(1)} of {activeDegree.totalCredits.toFixed(0)} credits
                  </Text>
                  <Text style={[styles.cardSubheading, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                    {insights.creditsRemaining !== null && insights.creditsRemaining > 0
                      ? `${insights.creditsRemaining.toFixed(1)} credits remaining in this program`
                      : 'Saved program credit requirement reached'}
                  </Text>
                </View>
                <Text style={[styles.progressPct, { color: theme.colors.accent, fontFamily: theme.fonts.bold }]}>
                  {progressPct}%
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: tokens.track }]}>
                <View style={[styles.fill, { width: `${progressPct}%`, backgroundColor: theme.colors.accent }]} />
              </View>
            </Card>
          </>
        ) : null}

        {/* Unresolved grades warning */}
        {insights.unresolvedCount > 0 ? (
          <View style={[styles.noticeCard, { backgroundColor: theme.colors.warningSoft }]}>
            <AlertTriangle size={18} color={theme.colors.warning} style={styles.noticeIcon} />
            <Text style={[styles.noticeText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
              {`${pluralize(insights.unresolvedCount, 'course')} ${insights.unresolvedCount === 1 ? 'has a grade' : 'have grades'} that does not match the active scale. Resolve ${insights.unresolvedCount === 1 ? 'it' : 'them'} in the semester to include ${insights.unresolvedCount === 1 ? 'it' : 'them'} correctly.`}
            </Text>
          </View>
        ) : null}

        {/* Semester breakdown */}
        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Semester breakdown
          </Text>
          <Text style={[styles.sectionMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
            {semesterSummaries.length} total
          </Text>
        </View>

        {semesterSummaries.map((s) => (
          <BreakdownCard
            key={s.semester.id}
            summary={s}
            maxPoints={maxPoints}
            delta={insights.deltasBySemesterId[s.semester.id] ?? null}
          />
        ))}

        <Text style={[styles.footerNote, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
          GPA values follow the active {activeScale.name} table. Semesters without graded courses show no GPA and are excluded from the chart.
        </Text>
      </ScrollView>
    </Screen>
  );
}

interface BreakdownCardProps {
  readonly summary: SemesterSummary;
  readonly maxPoints: number;
  readonly delta: number | null;
}

function BreakdownCard({ summary: s, maxPoints, delta }: BreakdownCardProps) {
  const theme = useTheme();
  const tokens = part5Tokens(theme);
  const tone = s.gpa === null ? null : gpaTone(s.gpa, maxPoints);
  const status = tone ? toneStatus(tone) : null;
  const fillPct = s.gpa === null ? 0 : Math.max(0, Math.min(1, s.gpa / maxPoints)) * 100;
  const gpaColor = s.gpa === null ? theme.colors.textTertiary : theme.colors[tone ?? 'accent'];

  const accessibilityLabel = `${s.semester.name}${s.semester.term ? `, ${s.semester.term}` : ''}: GPA ${formatGpa(s.gpa)}, ${s.credits.toFixed(2)} credits across ${s.courses.length} courses${s.unresolvedCount > 0 ? `, ${s.unresolvedCount} unresolved grades` : ''}${delta !== null ? `, ${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta).toFixed(2)} versus previous graded semester` : ''}.`;

  return (
    <Card style={styles.breakdownCard}>
      <View accessible accessibilityRole="text" accessibilityLabel={accessibilityLabel}>
        <View style={styles.breakdownRow}>
          <View style={styles.breakdownInfo}>
            <View style={styles.breakdownNameRow}>
              <Text
                style={[styles.breakdownName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                numberOfLines={2}
              >
                {s.semester.name}
              </Text>
              {s.semester.term ? <TermBadge term={s.semester.term} /> : null}
            </View>
            <Text style={[styles.breakdownMeta, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              {`${s.credits.toFixed(2)} credits · ${pluralize(s.courses.length, 'course')}`}
            </Text>
            {s.unresolvedCount > 0 ? (
              <View style={styles.unresolvedRow}>
                <AlertTriangle size={12} color={theme.colors.warning} />
                <Text style={[styles.unresolvedText, { color: theme.colors.warning, fontFamily: theme.fonts.medium }]}>
                  {`${s.unresolvedCount} unresolved ${s.unresolvedCount === 1 ? 'grade' : 'grades'}`}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.breakdownRight}>
            <Text
              style={[styles.breakdownGpa, { color: gpaColor, fontFamily: theme.fonts.bold }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatGpa(s.gpa)}
            </Text>
            <Text style={[styles.breakdownStatus, { color: s.gpa === null ? theme.colors.textTertiary : gpaColor, fontFamily: theme.fonts.medium }]}>
              {s.gpa === null ? 'No GPA yet' : status?.label}
            </Text>
          </View>
        </View>

        <View style={styles.breakdownBottom}>
          <View style={[styles.track, styles.breakdownTrack, { backgroundColor: tokens.track }]}>
            <View style={[styles.fill, { width: `${fillPct}%`, backgroundColor: gpaColor }]} />
          </View>
          {delta !== null ? (
            <View
              style={[
                styles.deltaChip,
                {
                  backgroundColor:
                    delta > 0
                      ? theme.colors.successSoft
                      : delta < 0
                        ? theme.colors.warningSoft
                        : tokens.surfaceMuted,
                },
              ]}
            >
              {delta > 0 ? (
                <ArrowUp size={12} color={theme.colors.success} />
              ) : delta < 0 ? (
                <ArrowDown size={12} color={theme.colors.warning} />
              ) : (
                <Minus size={12} color={theme.colors.textSecondary} />
              )}
              <Text
                style={[
                  styles.deltaChipText,
                  {
                    color:
                      delta > 0
                        ? theme.colors.success
                        : delta < 0
                          ? theme.colors.warning
                          : theme.colors.textSecondary,
                    fontFamily: theme.fonts.semiBold,
                  },
                ]}
              >
                {formatSignedDelta(delta)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Card>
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
    fontVariant: ['tabular-nums'],
  },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 14,
  },
  heroValue: {
    fontSize: 52,
    lineHeight: 58,
    fontVariant: ['tabular-nums'],
  },
  heroValueSide: {
    flex: 1,
    gap: 6,
  },
  heroStatusPill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroStatusText: {
    fontSize: 12,
  },
  heroValueCaption: {
    fontSize: 12.5,
    lineHeight: 18,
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
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
  },
  heroStat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroStatValue: {
    fontSize: 19,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  heroStatLabel: {
    fontSize: 11,
  },
  heroStatDivider: {
    width: StyleSheet.hairlineWidth,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.28)',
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
    fontSize: 12.5,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 23,
    flexShrink: 1,
  },
  sectionMeta: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  chartCard: {
    paddingVertical: 14,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
  },
  summaryIcon: {
    marginTop: 2,
  },
  summaryText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
  },
  highlightRow: {
    flexDirection: 'row',
    gap: 10,
  },
  highlightCard: {
    flex: 1,
    minWidth: 0,
  },
  highlightIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  highlightLabel: {
    fontSize: 11.5,
  },
  highlightName: {
    fontSize: 14,
    lineHeight: 19,
    marginTop: 2,
    minHeight: 38,
  },
  highlightValue: {
    fontSize: 24,
    lineHeight: 30,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  highlightMeta: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 2,
  },
  progressCard: {
    gap: 14,
  },
  progressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    minWidth: 0,
  },
  cardHeading: {
    fontSize: 15,
    lineHeight: 21,
  },
  cardSubheading: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  progressPct: {
    fontSize: 18,
    fontVariant: ['tabular-nums'],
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
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
  },
  noticeIcon: {
    marginTop: 1,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  breakdownCard: {
    marginBottom: 10,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  breakdownInfo: {
    flex: 1,
    minWidth: 0,
  },
  breakdownNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  breakdownName: {
    fontSize: 15,
    lineHeight: 21,
    flexShrink: 1,
  },
  breakdownMeta: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 4,
  },
  unresolvedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  unresolvedText: {
    fontSize: 11.5,
  },
  breakdownRight: {
    alignItems: 'flex-end',
    minWidth: 64,
  },
  breakdownGpa: {
    fontSize: 22,
    lineHeight: 27,
    fontVariant: ['tabular-nums'],
  },
  breakdownStatus: {
    fontSize: 11,
    marginTop: 2,
  },
  breakdownBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  breakdownTrack: {
    flex: 1,
  },
  deltaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  deltaChipText: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  footerNote: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 18,
    paddingHorizontal: 12,
  },
});
