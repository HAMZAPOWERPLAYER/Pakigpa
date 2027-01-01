import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Clock3, TriangleAlert } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { isInProgress } from '@/lib/calculator';
import type { CourseResolution } from '@/types';
import { SurfaceCard } from './SurfaceCard';
import { CreditBadge } from './CreditBadge';
import { GradeBadge } from './GradeBadge';
import { formatCreditHours } from './formatters';

export interface CourseCardProps {
  resolution: CourseResolution;
  /** When provided, the course info area becomes a button. */
  onPress?: () => void;
  /** Trailing action slot (edit/delete controls supplied by the screen). */
  right?: React.ReactNode;
  /** Tighter padding for dense lists. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Course row/card for semester detail and search results. Renders the real
 * course name, credit hours, marks/grade state and resolved grade points.
 * Action controls passed via `right` stay siblings of the optional open
 * pressable, never nested inside it.
 */
export function CourseCard({ resolution, onPress, right, compact = false, style, testID }: CourseCardProps) {
  const theme = useTheme();
  const { course, points, matchedLetter, unresolved } = resolution;
  const inProgress = isInProgress(course);
  const hasMarks = typeof course.marksPct === 'number' && Number.isFinite(course.marksPct);

  const accessibilityLabel = [
    `Course ${course.name}`,
    `${formatCreditHours(course.creditHours)} credit hours`,
    inProgress
      ? 'in progress, no grade yet'
      : unresolved
        ? `unrecognized grade ${course.gradeLetter ?? ''}`
        : matchedLetter
          ? `grade ${matchedLetter}${points !== null ? `, ${points.toFixed(2)} points` : ''}`
          : 'graded',
    hasMarks ? `${Math.round(course.marksPct ?? 0)} percent marks` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const info = (
    <View style={styles.info}>
      <Text
        style={[styles.name, compact ? styles.nameCompact : null, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
        numberOfLines={2}
      >
        {course.name}
      </Text>

      <View style={styles.badgesRow}>
        <CreditBadge credits={course.creditHours} />

        {inProgress ? (
          <View style={[styles.statusPill, { backgroundColor: theme.colors.surfaceMuted }]}>
            <Clock3 size={12} color={theme.colors.textSecondary} />
            <Text style={[styles.statusText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
              In progress
            </Text>
          </View>
        ) : unresolved ? (
          <GradeBadge letter={course.gradeLetter} unresolved size="sm" />
        ) : (
          <GradeBadge letter={matchedLetter ?? course.gradeLetter} points={points} size="sm" />
        )}

        {hasMarks ? (
          <View style={[styles.marksPill, { backgroundColor: theme.colors.surfaceMuted }]}>
            <Text style={[styles.marksText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
              {`Marks ${Math.round(course.marksPct ?? 0)}%`}
            </Text>
          </View>
        ) : null}
      </View>

      {unresolved ? (
        <View style={styles.warningRow}>
          <TriangleAlert size={13} color={theme.colors.warning} />
          <Text
            style={[styles.warningText, { color: theme.colors.warning, fontFamily: theme.fonts.medium }]}
            numberOfLines={2}
          >
            This grade does not match the active grading scale.
          </Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <SurfaceCard style={[compact ? styles.cardCompact : null, style]} testID={testID}>
      <View style={styles.row}>
        {onPress ? (
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            style={({ pressed }) => [styles.pressable, pressed ? styles.pressed : null]}
          >
            {info}
          </Pressable>
        ) : (
          <View
            style={styles.pressable}
            accessible
            accessibilityRole="text"
            accessibilityLabel={accessibilityLabel}
          >
            {info}
          </View>
        )}
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  cardCompact: {
    padding: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pressable: {
    flex: 1,
    minWidth: 0,
    borderRadius: 10,
  },
  pressed: {
    opacity: 0.7,
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 15.5,
    lineHeight: 21,
  },
  nameCompact: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  marksPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  marksText: {
    fontSize: 11.5,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  warningText: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  right: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
