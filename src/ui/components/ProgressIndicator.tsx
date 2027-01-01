import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

export type ProgressTone = 'accent' | 'success' | 'warning';

export interface ProgressIndicatorProps {
  /** Explicit 0..1 ratio. Takes precedence over `value`/`max`. */
  ratio?: number;
  /** Current value when using value/max form. */
  value?: number;
  /** Maximum value for the value/max form. */
  max?: number;
  height?: number;
  tone?: ProgressTone;
  /** Accessibility label describing what the progress represents. */
  label?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

/** Determinate progress bar with proper progressbar semantics. */
export function ProgressIndicator({
  ratio,
  value,
  max,
  height = 8,
  tone = 'accent',
  label = 'Progress',
  style,
  testID,
}: ProgressIndicatorProps) {
  const theme = useTheme();

  const resolvedRatio =
    typeof ratio === 'number'
      ? clamp01(ratio)
      : typeof value === 'number' && typeof max === 'number' && max > 0
        ? clamp01(value / max)
        : 0;

  const fillColor =
    tone === 'success' ? theme.colors.success : tone === 'warning' ? theme.colors.warning : theme.colors.accent;

  const percent = Math.round(resolvedRatio * 100);

  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: theme.colors.track }, style]}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: `${percent}%` }}
      testID={testID}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${resolvedRatio * 100}%`,
            borderRadius: height / 2,
            backgroundColor: fillColor,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
});
