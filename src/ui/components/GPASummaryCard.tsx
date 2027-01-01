import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ChevronDown, FileDown, Plus, Scale } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { formatGpa, DEFAULT_MAX_POINTS } from '@/lib/calculator';
import { withAlpha } from '@/lib/theme';
import { SurfaceCard } from './SurfaceCard';
import { GpaRing } from './GpaRing';
import { formatCreditHours } from './formatters';

export interface GPASummaryCardProps {
  /** Cumulative GPA (null renders an em dash). */
  gpa: number | null;
  /** Active scale maximum — derive with `scaleMaxPoints(activeScale)`. Never hardcode 4. */
  maxPoints: number;
  /** Total earned credit hours. */
  credits: number;
  degreeName?: string | null;
  scaleName?: string | null;
  semesterCount?: number;
  courseCount?: number;
  onDegreePress?: () => void;
  onScalePress?: () => void;
  onExport?: () => void;
  onAddSemester?: () => void;
  exporting?: boolean;
  canExport?: boolean;
  canAdd?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Primary GPA summary hero card. Sits on the controlled indigo→violet
 * gradient, uses the scale-aware `GpaRing` and `formatGpa`, and exposes
 * program/scale switching plus the two primary home actions.
 */
export function GPASummaryCard({
  gpa,
  maxPoints,
  credits,
  degreeName,
  scaleName,
  semesterCount,
  courseCount,
  onDegreePress,
  onScalePress,
  onExport,
  onAddSemester,
  exporting = false,
  canExport = true,
  canAdd = true,
  style,
  testID,
}: GPASummaryCardProps) {
  const theme = useTheme();
  const safeMax = Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : DEFAULT_MAX_POINTS;
  const muted = theme.colors.onGradientMuted;
  const onGradient = theme.colors.onGradient;

  const countText = (value: number | undefined): string =>
    typeof value === 'number' && Number.isFinite(value) ? String(value) : '—';

  return (
    <SurfaceCard tone="gradient" style={style} testID={testID}>
      {/* Program + scale selectors */}
      <View style={styles.selectorRow}>
        {onDegreePress ? (
          <Pressable
            onPress={onDegreePress}
            accessibilityRole="button"
            accessibilityLabel={`Active program: ${degreeName ?? 'none selected'}. Tap to change.`}
            style={({ pressed }) => [styles.programBlock, pressed ? styles.pressed : null]}
          >
            <Text style={[styles.overline, { color: muted, fontFamily: theme.fonts.semiBold }]}>
              PROGRAM
            </Text>
            <View style={styles.programNameRow}>
              <Text
                style={[styles.programName, { color: onGradient, fontFamily: theme.fonts.semiBold }]}
                numberOfLines={2}
              >
                {degreeName ?? 'No program selected'}
              </Text>
              <ChevronDown size={15} color={muted} style={styles.chevron} />
            </View>
          </Pressable>
        ) : (
          <View style={styles.programBlock}>
            <Text style={[styles.overline, { color: muted, fontFamily: theme.fonts.semiBold }]}>
              PROGRAM
            </Text>
            <Text
              style={[styles.programName, { color: onGradient, fontFamily: theme.fonts.semiBold }]}
              numberOfLines={2}
            >
              {degreeName ?? 'No program selected'}
            </Text>
          </View>
        )}

        {onScalePress ? (
          <Pressable
            onPress={onScalePress}
            accessibilityRole="button"
            accessibilityLabel={`Grading scale: ${scaleName ?? 'active scale'}. Tap to change.`}
            style={({ pressed }) => [
              styles.scaleChip,
              {
                backgroundColor: withAlpha(onGradient, 0.14),
                borderColor: withAlpha(onGradient, 0.26),
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Scale size={13} color={onGradient} />
            <Text
              style={[styles.scaleText, { color: onGradient, fontFamily: theme.fonts.semiBold }]}
              numberOfLines={1}
            >
              {scaleName ?? 'Active scale'}
            </Text>
            <ChevronDown size={13} color={onGradient} />
          </Pressable>
        ) : (
          <View
            style={[
              styles.scaleChip,
              { backgroundColor: withAlpha(onGradient, 0.12), borderColor: withAlpha(onGradient, 0.22) },
            ]}
          >
            <Scale size={13} color={onGradient} />
            <Text
              style={[styles.scaleText, { color: onGradient, fontFamily: theme.fonts.semiBold }]}
              numberOfLines={1}
            >
              {scaleName ?? 'Active scale'}
            </Text>
          </View>
        )}
      </View>

      {/* Ring + headline stats (single merged accessibility announcement) */}
      <View
        style={styles.heroRow}
        accessible
        accessibilityRole="summary"
        accessibilityLabel={`Cumulative GPA ${formatGpa(gpa)} out of ${safeMax.toFixed(1)}. ${formatCreditHours(
          credits,
        )} credit hours. ${countText(semesterCount)} semesters, ${countText(courseCount)} courses.`}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.ringWrap}
        >
          <GpaRing
            gpa={gpa}
            maxPoints={safeMax}
            size={118}
            stroke={11}
            label="CGPA"
            variant="onDark"
          />
        </View>
        <View style={styles.statsColumn}>
          <View style={styles.creditBlock}>
            <Text
              style={[styles.creditValue, { color: onGradient, fontFamily: theme.fonts.bold }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {formatCreditHours(credits)}
            </Text>
            <Text style={[styles.creditLabel, { color: muted, fontFamily: theme.fonts.medium }]}>
              Credit hours earned
            </Text>
          </View>
          <View
            style={[styles.countsRow, { borderColor: withAlpha(onGradient, 0.18) }]}
            accessibilityLabel={`${countText(semesterCount)} semesters, ${countText(courseCount)} courses`}
          >
            <View style={styles.countItem}>
              <Text style={[styles.countValue, { color: onGradient, fontFamily: theme.fonts.bold }]}>
                {countText(semesterCount)}
              </Text>
              <Text style={[styles.countLabel, { color: muted, fontFamily: theme.fonts.medium }]}>
                Semesters
              </Text>
            </View>
            <View style={[styles.countDivider, { backgroundColor: withAlpha(onGradient, 0.2) }]} />
            <View style={styles.countItem}>
              <Text style={[styles.countValue, { color: onGradient, fontFamily: theme.fonts.bold }]}>
                {countText(courseCount)}
              </Text>
              <Text style={[styles.countLabel, { color: muted, fontFamily: theme.fonts.medium }]}>
                Courses
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Actions */}
      {onExport || onAddSemester ? (
        <View style={styles.actionsRow}>
          {onExport ? (
            <GradientAction
              label={exporting ? 'Exporting…' : 'Export'}
              icon={exporting ? null : <FileDown size={16} color={onGradient} />}
              loading={exporting}
              onPress={onExport}
              disabled={exporting || !canExport}
              variant="subtle"
              accessibilityLabel="Export transcript PDF"
              accessibilityHint={canExport === false ? 'Export is unavailable until a program exists' : undefined}
            />
          ) : null}
          {onAddSemester ? (
            <GradientAction
              label="Add Semester"
              icon={<Plus size={17} color={theme.colors.gradientStart} />}
              onPress={onAddSemester}
              disabled={!canAdd}
              variant="solid"
              accessibilityLabel="Add a new semester"
            />
          ) : null}
        </View>
      ) : null}
    </SurfaceCard>
  );
}

interface GradientActionProps {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  variant: 'solid' | 'subtle';
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

function GradientAction({
  label,
  icon,
  onPress,
  variant,
  loading = false,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
}: GradientActionProps) {
  const theme = useTheme();
  const solid = variant === 'solid';
  const fg = solid ? theme.colors.gradientStart : theme.colors.onGradient;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.action,
        solid
          ? { backgroundColor: theme.colors.onGradient }
          : {
              backgroundColor: withAlpha(theme.colors.onGradient, 0.14),
              borderWidth: 1,
              borderColor: withAlpha(theme.colors.onGradient, 0.28),
            },
        pressed ? styles.actionPressed : null,
        disabled ? styles.actionDisabled : null,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={fg} /> : icon}
      <Text
        style={[styles.actionLabel, { color: fg, fontFamily: theme.fonts.semiBold }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  programBlock: {
    flex: 1,
    minWidth: 0,
  },
  overline: {
    fontSize: 10.5,
    lineHeight: 15,
    letterSpacing: 1,
  },
  programNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 1,
  },
  programName: {
    fontSize: 15,
    lineHeight: 21,
    flexShrink: 1,
  },
  chevron: {
    marginTop: 2,
  },
  scaleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    minHeight: 34,
    maxWidth: '46%',
    marginTop: 14,
  },
  scaleText: {
    fontSize: 11.5,
    lineHeight: 16,
    flexShrink: 1,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 14,
  },
  ringWrap: {
    width: 118,
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsColumn: {
    flex: 1,
    minWidth: 0,
  },
  creditBlock: {
    marginBottom: 10,
  },
  creditValue: {
    fontSize: 28,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
  },
  creditLabel: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 1,
  },
  countsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  countItem: {
    flex: 1,
    alignItems: 'center',
  },
  countDivider: {
    width: 1,
    alignSelf: 'stretch',
    marginVertical: 2,
  },
  countValue: {
    fontSize: 17,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  countLabel: {
    fontSize: 10.5,
    lineHeight: 15,
    marginTop: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  action: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  actionPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  actionDisabled: {
    opacity: 0.5,
  },
  actionLabel: {
    fontSize: 14,
    lineHeight: 19,
  },
  pressed: {
    opacity: 0.85,
  },
});
