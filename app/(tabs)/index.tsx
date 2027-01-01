import { UnityBanner } from '@/ads/UnityBanner';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Calculator,
  CalendarDays,
  ChevronRight,
  Clock3,
  FileDown,
  GraduationCap,
  Layers,
  Minus,
  Plus,
  Scale,
  TrendingUp,
} from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { EmptyState } from '@/ui/components/EmptyState';
import { GpaRing } from '@/ui/components/GpaRing';
import { TermBadge } from '@/ui/components/TermBadge';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useApp } from '@/store/AppContext';
import { formatGpa, scaleMaxPoints } from '@/lib/calculator';
import { shareTranscriptPdf } from '@/lib/export';
import { showSavedToast } from '@/lib/toast';
import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import {
  activityAccessibilityLabel,
  deltaDirection,
  deriveCreditProgress,
  deriveHomeStats,
  deriveLatestPerformance,
  deriveRecentActivity,
  describeGpaDelta,
  formatCourseLabel,
  formatCreditValue,
  formatScaleMax,
  formatSemesterLabel,
  part5Colors,
  semesterCardAccessibilityLabel,
  semesterCompletion,
  semesterMetaLine,
  semesterStatus,
  semesterStatusLabel,
  type CreditProgress,
  type HomeStats,
  type PreviousSemesterComparison,
  type RecentActivityItem,
} from '@/lib/part5HomeSemesters';
import type {
  CumulativeSummary,
  Degree,
  GradingScale,
  SemesterSummary,
} from '@/types';

/** Translucent overlays used only on top of the gradient hero card. */
const HERO_CHIP_BG = 'rgba(255, 255, 255, 0.14)';
const HERO_CHIP_BORDER = 'rgba(255, 255, 255, 0.30)';

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function ProgressBar({
  ratio,
  fillColor,
  trackColor,
  height = 8,
  accessibilityLabel,
}: {
  ratio: number;
  fillColor: string;
  trackColor: string;
  height?: number;
  accessibilityLabel?: string;
}) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const fill = Math.round(clamped * 100);
  return (
    <View
      style={[styles.progressTrack, { height, backgroundColor: trackColor, borderRadius: height / 2 }]}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: fill }}
    >
      <View
        style={{
          flex: clamped,
          height,
          backgroundColor: fillColor,
          borderRadius: height / 2,
        }}
      />
      <View style={{ flex: 1 - clamped }} />
    </View>
  );
}

function HeroStat({ value, label }: { value: string; label: string }) {
  const theme = useTheme();
  const tokens = part5Colors(theme.colors);
  return (
    <View
      style={styles.heroStat}
      accessibilityRole="text"
      accessibilityLabel={`${value} ${label}`}
    >
      <Text
        style={[styles.heroStatValue, { color: tokens.onGradient, fontFamily: theme.fonts.bold }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
      <Text
        style={[styles.heroStatLabel, { color: tokens.onGradientMuted, fontFamily: theme.fonts.medium }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

function QuickActionTile({
  icon,
  title,
  subtitle,
  onPress,
  accessibilityLabel,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.quickTile,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.cardBorder,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={[styles.quickIcon, { backgroundColor: theme.colors.accentSoft }]}>{icon}</View>
      <View style={styles.quickText}>
        <Text
          style={[styles.quickTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          style={[styles.quickSubtitle, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
          numberOfLines={2}
        >
          {subtitle}
        </Text>
      </View>
      <ChevronRight size={16} color={theme.colors.textTertiary} />
    </Pressable>
  );
}

function InsightCard({
  children,
  accessibilityLabel,
}: {
  children: ReactNode;
  accessibilityLabel?: string;
}) {
  return (
    <Card style={styles.insightCard} accessibilityLabel={accessibilityLabel}>
      {children}
    </Card>
  );
}

function CardHeading({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.cardHeading}>
      <View style={[styles.headingIcon, { backgroundColor: theme.colors.accentSoft }]}>{icon}</View>
      <View style={styles.cardHeadingText}>
        <Text
          style={[styles.cardHeadingTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.cardHeadingSubtitle, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Semester row                                                       */
/* ------------------------------------------------------------------ */

function SemesterListItem({
  summary,
  onOpen,
}: {
  summary: SemesterSummary;
  onOpen: (semesterId: string) => void;
}) {
  const theme = useTheme();
  const tokens = part5Colors(theme.colors);
  const status = semesterStatus(summary);
  const completion = semesterCompletion(summary);
  const statusColor =
    status === 'completed'
      ? theme.colors.success
      : status === 'in-progress'
        ? theme.colors.secondaryStrong
        : theme.colors.textSecondary;

  return (
    <Pressable
      onPress={() => onOpen(summary.semester.id)}
      accessibilityRole="button"
      accessibilityLabel={semesterCardAccessibilityLabel(summary)}
      accessibilityHint="Opens semester details and its courses"
      style={({ pressed }) => [styles.semesterPress, { opacity: pressed ? 0.9 : 1 }]}
    >
      <Card style={styles.semesterCard}>
        <View style={styles.semesterTopRow}>
          <View style={styles.statusLine}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text
              style={[styles.statusText, { color: statusColor, fontFamily: theme.fonts.semiBold }]}
              numberOfLines={1}
            >
              {semesterStatusLabel(status)}
            </Text>
            {summary.semester.term ? <TermBadge term={summary.semester.term} /> : null}
          </View>
          <ChevronRight size={18} color={theme.colors.textTertiary} />
        </View>

        <View style={styles.semesterMainRow}>
          <View style={styles.semesterInfo}>
            <Text
              style={[styles.semesterName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
              numberOfLines={2}
            >
              {summary.semester.name}
            </Text>
            <Text
              style={[styles.semesterMeta, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
              numberOfLines={2}
            >
              {semesterMetaLine(summary)}
            </Text>
          </View>
          <View style={styles.semesterGpa}>
            <Text
              style={[
                styles.semesterGpaValue,
                {
                  color: summary.gpa === null ? theme.colors.textTertiary : theme.colors.textPrimary,
                  fontFamily: theme.fonts.bold,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {formatGpa(summary.gpa)}
            </Text>
            <Text style={[styles.semesterGpaLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
              GPA
            </Text>
          </View>
        </View>

        {completion.total > 0 ? (
          <View style={styles.semesterProgress}>
            <ProgressBar
              ratio={completion.ratio}
              fillColor={status === 'completed' ? theme.colors.success : theme.colors.accent}
              trackColor={tokens.track}
              height={6}
              accessibilityLabel={`${completion.graded} of ${completion.total} courses graded`}
            />
            <Text
              style={[styles.semesterProgressText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
              numberOfLines={1}
            >
              {completion.graded} of {completion.total}{' '}
              {completion.total === 1 ? 'course' : 'courses'} graded
            </Text>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Recent activity row                                                */
/* ------------------------------------------------------------------ */

function ActivityRow({
  item,
  isLast,
  onOpen,
}: {
  item: RecentActivityItem;
  isLast: boolean;
  onOpen: (item: RecentActivityItem) => void;
}) {
  const theme = useTheme();
  const tokens = part5Colors(theme.colors);
  const isCourse = item.kind === 'course';
  return (
    <Pressable
      onPress={() => onOpen(item)}
      accessibilityRole="button"
      accessibilityLabel={activityAccessibilityLabel(item)}
      accessibilityHint={isCourse ? 'Opens this course in the editor' : 'Opens this semester'}
      style={({ pressed }) => [
        styles.activityRow,
        !isLast ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.cardBorder } : null,
        { opacity: pressed ? 0.75 : 1 },
      ]}
    >
      <View style={[styles.activityIcon, { backgroundColor: tokens.surfaceMuted }]}>
        {isCourse ? (
          <BookOpen size={17} color={theme.colors.accent} />
        ) : (
          <CalendarDays size={17} color={theme.colors.accent} />
        )}
      </View>
      <View style={styles.activityText}>
        <Text
          style={[styles.activityTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
          numberOfLines={2}
        >
          {item.title}
        </Text>
        <Text
          style={[styles.activitySubtitle, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
          numberOfLines={1}
        >
          {item.subtitle}
        </Text>
      </View>
      <Text
        style={[styles.activityDate, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
        numberOfLines={1}
      >
        {item.dateLabel}
      </Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard header (hero + insights + section heading)               */
/* ------------------------------------------------------------------ */

interface DashboardHeaderProps {
  readonly cumulative: CumulativeSummary;
  readonly activeDegree: Degree | null;
  readonly activeScale: GradingScale;
  readonly maxPoints: number;
  readonly stats: HomeStats;
  readonly performance: PreviousSemesterComparison | null;
  readonly creditProgress: CreditProgress | null;
  readonly activity: readonly RecentActivityItem[];
  readonly exporting: boolean;
  readonly reducedMotion: boolean;
  readonly onAddSemester: () => void;
  readonly onExport: () => void;
  readonly onPlanner: () => void;
  readonly onScales: () => void;
  readonly onDegrees: () => void;
  readonly onOpenSemester: (id: string) => void;
  readonly onOpenActivity: (item: RecentActivityItem) => void;
}

function DashboardHeader(props: DashboardHeaderProps) {
  const theme = useTheme();
  const tokens = part5Colors(theme.colors);
  const { width } = useWindowDimensions();
  const ringSize = width < 360 ? 100 : width < 400 ? 112 : 124;
  const {
    cumulative,
    activeDegree,
    activeScale,
    maxPoints,
    stats,
    performance,
    creditProgress,
    activity,
    exporting,
    reducedMotion,
  } = props;

  const delta = performance?.delta ?? null;
  const direction = deltaDirection(delta);
  const deltaColor =
    direction === 'up'
      ? theme.colors.success
      : direction === 'down'
        ? theme.colors.warning
        : theme.colors.textSecondary;

  return (
    <View>
      {/* ---------- Dominant CGPA hero ---------- */}
      <LinearGradient
        colors={[tokens.gradientStart, tokens.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <Pressable
          onPress={props.onDegrees}
          accessibilityRole="button"
          accessibilityLabel={`Active program: ${activeDegree?.name ?? 'None'}. Activate to manage programs.`}
          accessibilityHint="Opens programs and degrees"
          style={({ pressed }) => [styles.heroDegreeRow, { opacity: pressed ? 0.82 : 1 }]}
        >
          <View style={styles.heroDegreeIcon}>
            <GraduationCap size={17} color={tokens.onGradient} />
          </View>
          <Text
            style={[styles.heroDegreeName, { color: tokens.onGradient, fontFamily: theme.fonts.semiBold }]}
            numberOfLines={2}
          >
            {activeDegree?.name ?? 'No program selected'}
          </Text>
          <ChevronRight size={16} color={tokens.onGradientMuted} />
        </Pressable>

        <Pressable
          onPress={props.onScales}
          accessibilityRole="button"
          accessibilityLabel={`Grading scale: ${activeScale.name}, maximum ${formatScaleMax(maxPoints)} points. Activate to change scale.`}
          accessibilityHint="Opens grading scales"
          style={({ pressed }) => [styles.heroScaleChip, { opacity: pressed ? 0.82 : 1 }]}
        >
          <Scale size={13} color={tokens.onGradient} />
          <Text
            style={[styles.heroScaleText, { color: tokens.onGradient, fontFamily: theme.fonts.medium }]}
            numberOfLines={1}
          >
            {activeScale.name} · Max {formatScaleMax(maxPoints)}
          </Text>
          <ChevronRight size={13} color={tokens.onGradientMuted} />
        </Pressable>

        <View style={styles.heroMainRow}>
          <GpaRing
            gpa={cumulative.gpa}
            maxPoints={maxPoints}
            size={ringSize}
            stroke={12}
            caption={`out of ${formatScaleMax(maxPoints)}`}
            variant="onDark"
            animated={!reducedMotion}
          />
          <View style={styles.heroStatsGrid}>
            <HeroStat value={formatCreditValue(cumulative.totalCredits)} label="Credits" />
            <HeroStat value={String(stats.inProgressCourseCount)} label="In progress" />
            <HeroStat value={String(stats.semesterCount)} label={stats.semesterCount === 1 ? 'Semester' : 'Semesters'} />
            <HeroStat value={String(stats.courseCount)} label={stats.courseCount === 1 ? 'Course' : 'Courses'} />
          </View>
        </View>

        <View style={styles.heroActions}>
          <Pressable
            onPress={props.onAddSemester}
            accessibilityRole="button"
            accessibilityLabel="Add a new semester"
            style={({ pressed }) => [
              styles.heroPrimaryBtn,
              { backgroundColor: tokens.onGradient, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
            ]}
          >
            <Plus size={17} color={tokens.gradientStart} />
            <Text style={[styles.heroPrimaryText, { color: tokens.gradientStart, fontFamily: theme.fonts.bold }]}>
              Add Semester
            </Text>
          </Pressable>
          <Pressable
            onPress={props.onExport}
            disabled={exporting || stats.semesterCount === 0}
            accessibilityRole="button"
            accessibilityLabel="Export transcript as PDF"
            accessibilityState={{ disabled: exporting || stats.semesterCount === 0, busy: exporting }}
            style={({ pressed }) => [
              styles.heroGhostBtn,
              {
                borderColor: HERO_CHIP_BORDER,
                opacity: exporting || stats.semesterCount === 0 ? 0.55 : pressed ? 0.82 : 1,
              },
            ]}
          >
            <FileDown size={16} color={tokens.onGradient} />
            <Text style={[styles.heroGhostText, { color: tokens.onGradient, fontFamily: theme.fonts.semiBold }]}>
              {exporting ? 'Exporting…' : 'Export PDF'}
            </Text>
          </Pressable>
        </View>
      </LinearGradient>

      {/* ---------- Quick actions ---------- */}
      <View style={styles.quickGrid}>
        <QuickActionTile
          icon={<Calculator size={19} color={theme.colors.accent} />}
          title="What-if Planner"
          subtitle="Project future CGPA"
          onPress={props.onPlanner}
          accessibilityLabel="Open the What-if GPA planner"
        />
        <QuickActionTile
          icon={<Scale size={19} color={theme.colors.accent} />}
          title="Grading Scales"
          subtitle="HEC & custom tables"
          onPress={props.onScales}
          accessibilityLabel="Open grading scales"
        />
      </View>

      {/* ---------- Degree credit progress ---------- */}
      {creditProgress ? (
        <InsightCard
          accessibilityLabel={`Degree progress: ${formatCreditValue(creditProgress.earned)} of ${formatCreditValue(creditProgress.target)} credits, ${creditProgress.remaining} remaining`}
        >
          <CardHeading
            icon={<Award size={18} color={theme.colors.accent} />}
            title="Degree progress"
            subtitle={activeDegree?.name}
          />
          <View style={styles.progressBody}>
            <ProgressBar
              ratio={creditProgress.ratio}
              fillColor={theme.colors.accent}
              trackColor={tokens.track}
              height={9}
              accessibilityLabel={`${Math.round(creditProgress.ratio * 100)} percent of target credits completed`}
            />
            <View style={styles.progressLabels}>
              <Text style={[styles.progressLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                {formatCreditValue(creditProgress.earned)} / {formatCreditValue(creditProgress.target)} credits
              </Text>
              <Text style={[styles.progressLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                {formatCreditValue(creditProgress.remaining)} to go
              </Text>
            </View>
          </View>
        </InsightCard>
      ) : null}

      {/* ---------- Previous semester comparison ---------- */}
      {performance ? (
        <Pressable
          onPress={() => props.onOpenSemester(performance.latest.id)}
          accessibilityRole="button"
          accessibilityLabel={`Latest semester ${performance.latest.name}, GPA ${formatGpa(performance.latest.gpa)}. ${
            performance.delta === null ? 'No previous semester to compare.' : describeGpaDelta(performance.delta)
          }`}
          accessibilityHint="Opens this semester"
          style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
        >
          <InsightCard>
            <View style={styles.perfRow}>
              <View style={[styles.headingIcon, { backgroundColor: theme.colors.successSoft }]}>
                <TrendingUp size={18} color={theme.colors.success} />
              </View>
              <View style={styles.perfInfo}>
                <Text
                  style={[styles.perfEyebrow, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}
                >
                  LATEST SEMESTER
                </Text>
                <Text
                  style={[styles.perfName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                  numberOfLines={1}
                >
                  {performance.latest.name}
                  {performance.latest.term ? ` · ${performance.latest.term}` : ''}
                </Text>
                <Text
                  style={[styles.perfMeta, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                  numberOfLines={1}
                >
                  {formatCourseLabel(performance.latest.courseCount)} ·{' '}
                  {formatCreditValue(performance.latest.credits)} credits
                </Text>
              </View>
              <View style={styles.perfRight}>
                <Text
                  style={[styles.perfGpa, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
                  numberOfLines={1}
                >
                  {formatGpa(performance.latest.gpa)}
                </Text>
                {performance.delta !== null ? (
                  <View style={[styles.deltaPill, { backgroundColor: theme.colors.inputBg }]}>
                    {direction === 'up' ? (
                      <ArrowUpRight size={13} color={deltaColor} />
                    ) : direction === 'down' ? (
                      <ArrowDownRight size={13} color={deltaColor} />
                    ) : (
                      <Minus size={13} color={deltaColor} />
                    )}
                    <Text style={[styles.deltaText, { color: deltaColor, fontFamily: theme.fonts.bold }]}>
                      {performance.delta > 0 ? '+' : ''}
                      {performance.delta.toFixed(2)}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.perfFirst, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                    First graded
                  </Text>
                )}
              </View>
            </View>
            {performance.delta !== null ? (
              <Text
                style={[styles.perfDeltaLine, { color: deltaColor, fontFamily: theme.fonts.medium }]}
                numberOfLines={2}
              >
                {describeGpaDelta(performance.delta)}
              </Text>
            ) : (
              <Text
                style={[styles.perfDeltaLine, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                numberOfLines={2}
              >
                Add another graded semester to see your GPA trend here.
              </Text>
            )}
          </InsightCard>
        </Pressable>
      ) : null}

      {/* ---------- Recent activity ---------- */}
      {activity.length > 0 ? (
        <InsightCard accessibilityLabel="Recent academic activity">
          <CardHeading icon={<Clock3 size={18} color={theme.colors.accent} />} title="Recent activity" />
          <View style={styles.activityList}>
            {activity.map((item, index) => (
              <ActivityRow
                key={item.key}
                item={item}
                isLast={index === activity.length - 1}
                onOpen={props.onOpenActivity}
              />
            ))}
          </View>
        </InsightCard>
      ) : null}

      {/* ---------- Semesters section heading ---------- */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Layers size={18} color={theme.colors.accent} />
          <Text
            style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
            accessibilityRole="header"
          >
            Semesters
          </Text>
          <View style={[styles.countBadge, { backgroundColor: theme.colors.accentSoft }]}>
            <Text style={[styles.countText, { color: theme.colors.accent, fontFamily: theme.fonts.bold }]}>
              {stats.semesterCount}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={props.onAddSemester}
          accessibilityRole="button"
          accessibilityLabel="Add another semester"
          style={({ pressed }) => [styles.sectionAddBtn, { opacity: pressed ? 0.7 : 1 }]}
          hitSlop={6}
        >
          <Plus size={15} color={theme.colors.accent} />
          <Text style={[styles.sectionAddText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>
            New
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Polished empty state                                               */
/* ------------------------------------------------------------------ */

function EmptyDashboard({
  hasDegree,
  onPrimary,
  onScales,
  onPlanner,
}: {
  hasDegree: boolean;
  onPrimary: () => void;
  onScales: () => void;
  onPlanner: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.emptyWrap}>
      <EmptyState
        icon={<GraduationCap size={34} color={theme.colors.accent} />}
        title={hasDegree ? 'No semesters yet' : 'Welcome to PakiGPA'}
        message={
          hasDegree
            ? 'Add your first semester, drop in courses with credit hours and grades, and watch your CGPA build itself.'
            : 'Create your degree program to start tracking semester and cumulative GPA against the right Pakistani grading scale.'
        }
        action={
          <Button
            label={hasDegree ? 'Add your first semester' : 'Set up your degree'}
            size="lg"
            onPress={onPrimary}
            icon={<Plus size={18} color={theme.colors.accentOn} />}
          />
        }
      />
      <View style={styles.emptySecondary}>
        <Pressable
          onPress={hasDegree ? onPlanner : onScales}
          accessibilityRole="button"
          accessibilityLabel={hasDegree ? 'Try the What-if GPA planner' : 'Browse grading scales'}
          style={({ pressed }) => [
            styles.emptySecondaryBtn,
            { borderColor: theme.colors.cardBorder, backgroundColor: theme.colors.card, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          {hasDegree ? (
            <Calculator size={16} color={theme.colors.accent} />
          ) : (
            <Scale size={16} color={theme.colors.accent} />
          )}
          <Text style={[styles.emptySecondaryText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            {hasDegree ? 'Try the What-if Planner' : 'Browse grading scales'}
          </Text>
        </Pressable>
      </View>

      <Card style={styles.howCard}>
        <Text style={[styles.howTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
          How PakiGPA works
        </Text>
        {[
          { icon: <GraduationCap size={16} color={theme.colors.accent} />, text: 'Create your degree and pick its grading scale.' },
          { icon: <CalendarDays size={16} color={theme.colors.accent} />, text: 'Add a semester for each term you study.' },
          { icon: <BookOpen size={16} color={theme.colors.accent} />, text: 'Add courses with credits and marks or grades.' },
        ].map((step, index) => (
          <View key={index} style={styles.howRow}>
            <View style={[styles.howIcon, { backgroundColor: theme.colors.accentSoft }]}>{step.icon}</View>
            <Text style={[styles.howText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              {step.text}
            </Text>
          </View>
        ))}
      </Card>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                             */
/* ------------------------------------------------------------------ */

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const app = useApp();
  const reducedMotion = useReducedMotion();
  const [exporting, setExporting] = useState(false);

  const { activeDegree, activeScale, semesterSummaries, cumulative } = app;
  const maxPoints = useMemo(() => scaleMaxPoints(activeScale), [activeScale]);

  const stats = useMemo(() => deriveHomeStats(semesterSummaries), [semesterSummaries]);
  const performance = useMemo(() => deriveLatestPerformance(semesterSummaries), [semesterSummaries]);
  const creditProgress = useMemo(
    () => deriveCreditProgress(activeDegree?.totalCredits ?? null, cumulative.totalCredits),
    [activeDegree?.totalCredits, cumulative.totalCredits],
  );
  const activity = useMemo(() => deriveRecentActivity(semesterSummaries, 4), [semesterSummaries]);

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

  const goAddSemester = useCallback(() => {
    hapticMedium();
    router.push('/semester/new');
  }, [router]);

  const goPlanner = useCallback(() => {
    hapticLight();
    router.push('/planner');
  }, [router]);

  const goScales = useCallback(() => {
    hapticLight();
    router.push('/scales');
  }, [router]);

  const goDegrees = useCallback(() => {
    hapticLight();
    router.push('/degrees');
  }, [router]);

  const openSemester = useCallback(
    (semesterId: string) => {
      hapticLight();
      router.push(`/semester/${semesterId}`);
    },
    [router],
  );

  const openCourse = useCallback(
    (courseId: string) => {
      hapticLight();
      router.push({ pathname: '/course/edit', params: { courseId } });
    },
    [router],
  );

  const openActivity = useCallback(
    (item: RecentActivityItem) => {
      if (item.kind === 'course') openCourse(item.courseId);
      else openSemester(item.semesterId);
    },
    [openCourse, openSemester],
  );

  const keyExtractor = useCallback((item: SemesterSummary) => item.semester.id, []);

  const renderSemester = useCallback(
    ({ item }: { item: SemesterSummary }) => <SemesterListItem summary={item} onOpen={openSemester} />,
    [openSemester],
  );

  if (!activeDegree || semesterSummaries.length === 0) {
    return (
      <Screen noAnimation={reducedMotion}>
        <Header title="PakiGPA" subtitle="Your academic overview" noBack />
        <ScrollView
          contentContainerStyle={styles.emptyListContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <EmptyDashboard
            hasDegree={Boolean(activeDegree)}
            onPrimary={activeDegree ? goAddSemester : goDegrees}
            onScales={goScales}
            onPlanner={goPlanner}
          />
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen noAnimation={reducedMotion}>
      <Header title="PakiGPA" subtitle={`${activeDegree.name} · ${formatSemesterLabel(stats.semesterCount)}`} noBack />
      <FlatList
        data={semesterSummaries}
        keyExtractor={keyExtractor}
        renderItem={renderSemester}
        ListHeaderComponent={
          <>
          <DashboardHeader
            cumulative={cumulative}
            activeDegree={activeDegree}
            activeScale={activeScale}
            maxPoints={maxPoints}
            stats={stats}
            performance={performance}
            creditProgress={creditProgress}
            activity={activity}
            exporting={exporting}
            reducedMotion={reducedMotion}
            onAddSemester={goAddSemester}
            onExport={() => void onExportPdf()}
            onPlanner={goPlanner}
            onScales={goScales}
            onDegrees={goDegrees}
            onOpenSemester={openSemester}
            onOpenActivity={openActivity}
          />
          <UnityBanner />
          </>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <Button
              label="Add another semester"
              variant="secondary"
              size="lg"
              onPress={goAddSemester}
              icon={<Plus size={18} color={theme.colors.accent} />}
              accessibilityLabel="Add another semester"
            />
          </View>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  emptyListContent: {
    paddingBottom: 32,
    flexGrow: 1,
  },
  /* Hero */
  hero: {
    borderRadius: 24,
    padding: 16,
    marginTop: 4,
  },
  heroDegreeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  heroDegreeIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: HERO_CHIP_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroDegreeName: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
  },
  heroScaleChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: HERO_CHIP_BORDER,
    backgroundColor: HERO_CHIP_BG,
    paddingHorizontal: 11,
    minHeight: 32,
    maxWidth: '100%',
  },
  heroScaleText: {
    fontSize: 11.5,
    lineHeight: 15,
    flexShrink: 1,
  },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
  },
  heroStatsGrid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  heroStat: {
    width: '48%',
  },
  heroStatValue: {
    fontSize: 19,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  heroStatLabel: {
    fontSize: 10,
    lineHeight: 13,
    marginTop: 1,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  heroPrimaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  heroPrimaryText: {
    fontSize: 14,
    lineHeight: 18,
  },
  heroGhostBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  heroGhostText: {
    fontSize: 14,
    lineHeight: 18,
  },
  /* Quick actions */
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  quickTile: {
    flex: 1,
    minHeight: 72,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: {
    flex: 1,
  },
  quickTitle: {
    fontSize: 13.5,
    lineHeight: 18,
  },
  quickSubtitle: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 1,
  },
  /* Insight cards */
  insightCard: {
    marginTop: 12,
    padding: 16,
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  headingIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeadingText: {
    flex: 1,
  },
  cardHeadingTitle: {
    fontSize: 15.5,
    lineHeight: 20,
  },
  cardHeadingSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 1,
  },
  progressBody: {
    marginTop: 14,
  },
  progressTrack: {
    width: '100%',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
  },
  progressLabel: {
    fontSize: 12,
    lineHeight: 17,
  },
  /* Performance */
  perfRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  perfInfo: {
    flex: 1,
  },
  perfEyebrow: {
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
  },
  perfName: {
    fontSize: 15,
    lineHeight: 20,
    marginTop: 1,
  },
  perfMeta: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  perfRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  perfGpa: {
    fontSize: 24,
    lineHeight: 29,
    fontVariant: ['tabular-nums'],
  },
  deltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  deltaText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
  },
  perfFirst: {
    fontSize: 10.5,
    lineHeight: 15,
  },
  perfDeltaLine: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 12,
  },
  /* Activity */
  activityList: {
    marginTop: 6,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 56,
    paddingVertical: 10,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityText: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    lineHeight: 19,
  },
  activitySubtitle: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 1,
  },
  activityDate: {
    fontSize: 11,
    lineHeight: 15,
    marginLeft: 4,
  },
  /* Section heading */
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 19,
    lineHeight: 25,
  },
  countBadge: {
    minWidth: 24,
    height: 22,
    borderRadius: 999,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 12,
    lineHeight: 16,
  },
  sectionAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  sectionAddText: {
    fontSize: 13.5,
    lineHeight: 18,
  },
  /* Semester card */
  semesterPress: {
    marginBottom: 10,
  },
  semesterCard: {
    padding: 15,
  },
  semesterTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11.5,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  semesterMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 10,
  },
  semesterInfo: {
    flex: 1,
  },
  semesterName: {
    fontSize: 16.5,
    lineHeight: 22,
  },
  semesterMeta: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 4,
  },
  semesterGpa: {
    alignItems: 'flex-end',
    minWidth: 58,
  },
  semesterGpaValue: {
    fontSize: 23,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
  semesterGpaLabel: {
    fontSize: 10.5,
    lineHeight: 14,
    marginTop: 1,
  },
  semesterProgress: {
    marginTop: 12,
    gap: 6,
  },
  semesterProgressText: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  /* Footer */
  footer: {
    marginTop: 6,
  },
  /* Empty state */
  emptyWrap: {
    paddingTop: 24,
  },
  emptySecondary: {
    paddingHorizontal: 32,
    marginTop: -4,
  },
  emptySecondaryBtn: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  emptySecondaryText: {
    fontSize: 14,
    lineHeight: 19,
  },
  howCard: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 18,
  },
  howTitle: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 12,
  },
  howRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 7,
  },
  howIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});
