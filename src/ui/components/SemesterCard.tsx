import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  CheckCircle2,
  CircleDashed,
  Clock3,
  Copy,
  Pencil,
  Trash2,
  TriangleAlert,
} from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { formatGpa } from '@/lib/calculator';
import {
  semesterStatus,
  semesterStatusLabel,
  type SemesterStatus,
} from '@/lib/part5HomeSemesters';
import type { SemesterSummary } from '@/types';
import { SurfaceCard } from './SurfaceCard';
import { TermBadge } from './TermBadge';
import { IconButton } from './IconButton';
import { formatCount, formatCreditHours } from './formatters';

export interface SemesterCardProps {
  summary: SemesterSummary;
  onPress: () => void;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Semester list card. Renders only real stored fields: name, term, status,
 * credits, course count, unresolved grades and the computed GPA. Edit /
 * duplicate / delete actions are sibling controls (never nested inside the
 * open action) so accessibility and touch handling stay predictable.
 */
export function SemesterCard({
  summary,
  onPress,
  onEdit,
  onDuplicate,
  onDelete,
  style,
  testID,
}: SemesterCardProps) {
  const theme = useTheme();
  const { semester, courses, credits, gpa, unresolvedCount } = summary;
  const status = semesterStatus(summary);
  const statusLabel = semesterStatusLabel(status);
  const hasActions = Boolean(onEdit || onDuplicate || onDelete);

  const accessibilityLabel = [
    `Open ${semester.name}`,
    semester.term ? `term ${semester.term}` : null,
    `status ${statusLabel}`,
    `GPA ${formatGpa(gpa)}`,
    `${formatCreditHours(credits)} credit hours`,
    formatCount(courses.length, 'course'),
    unresolvedCount > 0 ? `${unresolvedCount} unresolved grades` : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <SurfaceCard style={style} testID={testID}>
      <View style={styles.topRow}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          style={({ pressed }) => [styles.main, pressed ? styles.pressed : null]}
        >
          <View style={styles.titleRow}>
            <Text
              style={[styles.name, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
              numberOfLines={2}
            >
              {semester.name}
            </Text>
            {semester.term ? <TermBadge term={semester.term} /> : null}
          </View>

          <View style={styles.metaRow}>
            <StatusPill status={status} label={statusLabel} />
            <Text
              style={[styles.meta, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
              numberOfLines={2}
            >
              {`${formatCreditHours(credits)} cr · ${formatCount(courses.length, 'course')}`}
            </Text>
          </View>

          {unresolvedCount > 0 ? (
            <View style={styles.warningRow}>
              <TriangleAlert size={13} color={theme.colors.warning} />
              <Text
                style={[styles.warningText, { color: theme.colors.warning, fontFamily: theme.fonts.medium }]}
                numberOfLines={2}
              >
                {`${unresolvedCount} unresolved grade${unresolvedCount === 1 ? '' : 's'} — check the grading scale`}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <View style={styles.gpaBlock} pointerEvents="none">
          <Text
            style={[
              styles.gpaValue,
              {
                color: gpa === null ? theme.colors.textTertiary : theme.colors.textPrimary,
                fontFamily: theme.fonts.bold,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {formatGpa(gpa)}
          </Text>
          <Text style={[styles.gpaLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
            GPA
          </Text>
        </View>
      </View>

      {hasActions ? (
        <View style={[styles.actions, { borderTopColor: theme.colors.border }]}>
          {onEdit ? (
            <IconButton
              icon={<Pencil size={17} color={theme.colors.textSecondary} />}
              accessibilityLabel={`Edit ${semester.name}`}
              onPress={onEdit}
              variant="filled"
              size={40}
            />
          ) : null}
          {onDuplicate ? (
            <IconButton
              icon={<Copy size={17} color={theme.colors.textSecondary} />}
              accessibilityLabel={`Duplicate ${semester.name}`}
              onPress={onDuplicate}
              variant="filled"
              size={40}
            />
          ) : null}
          {onDelete ? (
            <IconButton
              icon={<Trash2 size={17} color={theme.colors.danger} />}
              accessibilityLabel={`Delete ${semester.name}`}
              onPress={onDelete}
              variant="filled"
              size={40}
            />
          ) : null}
        </View>
      ) : null}
    </SurfaceCard>
  );
}

function StatusPill({ status, label }: { status: SemesterStatus; label: string }) {
  const theme = useTheme();
  const palette = (() => {
    switch (status) {
      case 'completed':
        return { bg: theme.colors.successSoft, fg: theme.colors.success, Icon: CheckCircle2 };
      case 'in-progress':
        return { bg: theme.colors.accentSoft, fg: theme.colors.accent, Icon: Clock3 };
      default:
        return { bg: theme.colors.surfaceMuted, fg: theme.colors.textSecondary, Icon: CircleDashed };
    }
  })();
  const { Icon } = palette;

  return (
    <View style={[styles.statusPill, { backgroundColor: palette.bg }]}>
      <Icon size={12} color={palette.fg} />
      <Text style={[styles.statusText, { color: palette.fg, fontFamily: theme.fonts.semiBold }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  main: {
    flex: 1,
    minWidth: 0,
    borderRadius: 10,
  },
  pressed: {
    opacity: 0.7,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  name: {
    fontSize: 16,
    lineHeight: 22,
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 11,
    lineHeight: 15,
  },
  meta: {
    fontSize: 12.5,
    lineHeight: 18,
    flexShrink: 1,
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
  gpaBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 52,
    paddingLeft: 4,
  },
  gpaValue: {
    fontSize: 22,
    lineHeight: 27,
    fontVariant: ['tabular-nums'],
  },
  gpaLabel: {
    fontSize: 10.5,
    lineHeight: 14,
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
