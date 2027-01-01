import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

export type GradeBadgeTone = 'accent' | 'success' | 'warning' | 'danger' | 'neutral';

export interface GradeBadgeProps {
  /** Letter grade to display (null renders an em dash). */
  letter?: string | null;
  /** Grade points, shown after the letter when provided. */
  points?: number | null;
  /** Marks percentage, shown instead of points for marks-only courses. */
  marksPct?: number | null;
  unresolved?: boolean;
  tone?: GradeBadgeTone;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Compact grade pill. Color is always paired with the letter/points text
 * and an accessibility label, so status is never color-only.
 */
export function GradeBadge({
  letter,
  points,
  marksPct,
  unresolved = false,
  tone,
  size = 'md',
  style,
  testID,
}: GradeBadgeProps) {
  const theme = useTheme();

  const effectiveTone: GradeBadgeTone = tone ?? (unresolved ? 'danger' : letter ? 'accent' : 'neutral');

  const { bg, fg } = (() => {
    switch (effectiveTone) {
      case 'success':
        return { bg: theme.colors.successSoft, fg: theme.colors.success };
      case 'warning':
        return { bg: theme.colors.warningSoft, fg: theme.colors.warning };
      case 'danger':
        return { bg: theme.colors.dangerSoft, fg: theme.colors.danger };
      case 'neutral':
        return { bg: theme.colors.surfaceMuted, fg: theme.colors.textSecondary };
      case 'accent':
      default:
        return { bg: theme.colors.accentSoft, fg: theme.colors.accent };
    }
  })();

  const letterText = letter && letter.trim().length > 0 ? letter.trim() : '—';
  const detail = unresolved
    ? 'Unresolved'
    : typeof marksPct === 'number' && Number.isFinite(marksPct)
      ? `${Math.round(marksPct)}%`
      : typeof points === 'number' && Number.isFinite(points)
        ? points.toFixed(2)
        : null;

  const accessibilityLabel = [
    `Grade ${letterText}`,
    detail ? detail : null,
    unresolved ? 'not recognized on the active scale' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View
      style={[
        styles.badge,
        size === 'sm' ? styles.badgeSm : null,
        { backgroundColor: bg },
        style,
      ]}
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Text
        style={[
          styles.letter,
          size === 'sm' ? styles.letterSm : null,
          { color: fg, fontFamily: theme.fonts.bold },
        ]}
        numberOfLines={1}
      >
        {letterText}
      </Text>
      {detail ? (
        <Text
          style={[
            styles.detail,
            size === 'sm' ? styles.detailSm : null,
            { color: fg, fontFamily: theme.fonts.semiBold },
          ]}
          numberOfLines={1}
        >
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  letter: {
    fontSize: 13,
    lineHeight: 18,
  },
  letterSm: {
    fontSize: 12,
    lineHeight: 16,
  },
  detail: {
    fontSize: 11.5,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  detailSm: {
    fontSize: 10.5,
    lineHeight: 14,
  },
});
