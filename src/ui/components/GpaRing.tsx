import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/hooks/useTheme';
import { useCountUp } from '@/hooks/useCountUp';
import { gpaTone, type GpaTone } from '@/lib/gpaTone';
import { palette } from '@/lib/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const TONE_STOPS = {
  accent: [palette.indigo500, palette.teal400],
  success: ['#16A34A', palette.teal400],
  warning: ['#D97706', '#FBBF24'],
} as const satisfies Record<GpaTone, readonly [string, string]>;

interface GpaRingProps {
  /** 0..maxPoints (default 4) — null renders an empty ring with an em dash. */
  gpa: number | null;
  /** Maximum GPA supported by the active grading scale (default 4). */
  maxPoints?: number;
  size?: number;
  stroke?: number;
  label?: string;
  caption?: string;
  /** Animate the number and the arc (default true). */
  animated?: boolean;
  /** `onDark` switches text/track colors for gradient hero backgrounds. */
  variant?: 'default' | 'onDark';
}

/** Animated gradient CGPA ring — the dashboard hero element. */
export function GpaRing({
  gpa,
  maxPoints = 4,
  size = 148,
  stroke = 12,
  label = 'CGPA',
  caption,
  animated = true,
  variant = 'default',
}: GpaRingProps) {
  const theme = useTheme();
  const onDark = variant === 'onDark';
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeMax = Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : 4;
  const fraction = gpa === null ? 0 : Math.max(0, Math.min(1, gpa / safeMax));

  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = animated ? withTiming(fraction, { duration: 900 }) : fraction;
  }, [fraction, progress, animated]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  const tone = gpaTone(gpa, safeMax);
  const [stopFrom, stopTo] = TONE_STOPS[tone];
  const countUp = useCountUp(gpa);
  const shown = animated ? countUp : gpa;
  const display = shown === null ? '—' : shown.toFixed(2);
  const valueColor = onDark
    ? '#FFFFFF'
    : gpa === null
      ? theme.colors.textTertiary
      : theme.colors.textPrimary;
  const labelColor = onDark ? 'rgba(255, 255, 255, 0.72)' : theme.colors.textTertiary;
  const trackColor = onDark ? 'rgba(255, 255, 255, 0.22)' : theme.colors.skeleton;

  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      accessibilityRole="text"
      accessibilityLabel={`${label} ${display}${caption ? `, ${caption}` : ''} out of ${safeMax.toFixed(2)}`}
    >
      {/* soft glow behind the ring */}
      <View
        pointerEvents="none"
        style={[
          styles.glow,
          {
            width: size * 0.62,
            height: size * 0.62,
            borderRadius: size,
            backgroundColor: onDark
              ? 'rgba(255, 255, 255, 0.14)'
              : theme.isDark
                ? 'rgba(124, 116, 242, 0.16)'
                : 'rgba(79, 70, 229, 0.10)',
          },
        ]}
      />
      <Svg width={size} height={size}>
        <Defs>
          <SvgGradient id="gpaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={stopFrom} />
            <Stop offset="100%" stopColor={stopTo} />
          </SvgGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#gpaRingGrad)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          rotation="-90"
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.value, { color: valueColor, fontFamily: theme.fonts.bold }]} numberOfLines={1}>
          {display}
        </Text>
        <Text style={[styles.label, { color: labelColor, fontFamily: theme.fonts.medium }]}>
          {label}
        </Text>
        {caption ? (
          <Text style={[styles.caption, { color: labelColor, fontFamily: theme.fonts.regular }]}>
            {caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
  },
  value: {
    fontSize: 32,
    lineHeight: 38,
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: 12,
    marginTop: 2,
  },
  caption: {
    fontSize: 11,
    marginTop: 2,
  },
});
