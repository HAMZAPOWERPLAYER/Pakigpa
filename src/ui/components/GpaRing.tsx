import React, { useEffect, useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useCountUp } from '@/hooks/useCountUp';
import { gpaTone, type GpaTone } from '@/lib/gpaTone';
import { palette, withAlpha } from '@/lib/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface GpaRingProps {
  /** 0..maxPoints — null renders an empty ring with an em dash. */
  gpa: number | null;
  /** Maximum GPA supported by the active grading scale (default 4 fallback). */
  maxPoints?: number;
  size?: number;
  stroke?: number;
  label?: string;
  caption?: string;
  /** Animate the number and the arc (default true; disabled under reduced motion). */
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
  const reducedMotion = useReducedMotion();
  const animate = animated && !reducedMotion;
  const onDark = variant === 'onDark';
  const rawId = useId();
  const gradientId = `gpaRingGrad${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;

  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeMax = Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : 4;
  const fraction = gpa === null ? 0 : Math.max(0, Math.min(1, gpa / safeMax));

  const progress = useSharedValue(animate ? 0 : fraction);
  useEffect(() => {
    if (!animate) {
      progress.value = fraction;
      return;
    }
    progress.value = withTiming(fraction, { duration: 900 });
  }, [fraction, progress, animate]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  const tone = gpaTone(gpa, safeMax);
  const stops = toneStops(tone, theme.colors.chartLine, theme.colors.chartPoint, theme.colors.success, theme.colors.warning);
  const countUp = useCountUp(gpa);
  const shown = animate ? countUp : gpa;
  const display = shown === null ? '—' : shown.toFixed(2);
  const valueColor = onDark ? theme.colors.onGradient : gpa === null ? theme.colors.textTertiary : theme.colors.textPrimary;
  const labelColor = onDark ? theme.colors.onGradientMuted : theme.colors.textSecondary;
  const trackColor = onDark ? withAlpha(theme.colors.onGradient, 0.22) : theme.colors.track;
  const glowColor = onDark
    ? withAlpha(theme.colors.onGradient, 0.14)
    : withAlpha(theme.colors.accent, theme.isDark ? 0.2 : 0.1);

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
            backgroundColor: glowColor,
          },
        ]}
      />
      <Svg width={size} height={size}>
        <Defs>
          <SvgGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={stops[0]} />
            <Stop offset="100%" stopColor={stops[1]} />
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
          stroke={`url(#${gradientId})`}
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
        <Text
          style={[styles.value, { color: valueColor, fontFamily: theme.fonts.bold }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {display}
        </Text>
        <Text style={[styles.label, { color: labelColor, fontFamily: theme.fonts.medium }]}>
          {label}
        </Text>
        {caption ? (
          <Text
            style={[styles.caption, { color: labelColor, fontFamily: theme.fonts.regular }]}
            numberOfLines={1}
          >
            {caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function toneStops(
  tone: GpaTone,
  chartLine: string,
  chartPoint: string,
  success: string,
  warning: string,
): readonly [string, string] {
  switch (tone) {
    case 'success':
      return [success, chartPoint];
    case 'warning':
      return [warning, palette.warning400];
    case 'accent':
    default:
      return [chartLine, chartPoint];
  }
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
    paddingHorizontal: 8,
  },
  value: {
    fontSize: 32,
    lineHeight: 38,
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  caption: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
});
