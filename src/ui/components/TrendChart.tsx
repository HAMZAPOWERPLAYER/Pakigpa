import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface TrendChartProps {
  /** GPA per semester in chronological order. */
  points: readonly (readonly [label: string, gpa: number])[];
  height?: number;
  /** Maximum GPA supported by the active grading scale (default 4 fallback). */
  maxPoints?: number;
}

interface Pt {
  x: number;
  y: number;
}

/** Catmull-Rom → cubic bezier for a smooth, natural curve. */
function smoothPath(pts: readonly Pt[]): string {
  if (pts.length === 0) return '';
  const first = pts[0];
  if (!first) return '';
  if (pts.length === 1) return `M ${first.x} ${first.y}`;
  let d = `M ${first.x} ${first.y}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    if (!p1 || !p2) break;
    const p0 = pts[Math.max(0, i - 1)];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - (p0?.x ?? p1.x)) / 6;
    const c1y = p1.y + (p2.y - (p0?.y ?? p1.y)) / 6;
    const c2x = p2.x - ((p3?.x ?? p2.x) - p1.x) / 6;
    const c2y = p2.y - ((p3?.y ?? p2.y) - p1.y) / 6;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

const PAD_L = 34;
const PAD_R = 16;
const PAD_T = 18;
const PAD_B = 30;

/**
 * Designer-grade GPA trend: smooth bezier curve with gradient area fill,
 * animated draw-in (disabled under reduced motion), scale-aware
 * 0..maxPoints axis, and tappable dots with a tooltip. Pure
 * react-native-svg — no chart library, fully theme-aware.
 */
export function TrendChart({ points, height = 220, maxPoints = 4 }: TrendChartProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const fallbackWidth = Math.max(240, windowWidth - 64);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  const chartWidth = measuredWidth ?? fallbackWidth;

  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (Number.isFinite(width) && width > 0) {
      setMeasuredWidth((prev) => (prev === null || Math.abs(prev - width) > 0.5 ? width : prev));
    }
  }, []);

  const innerW = chartWidth - PAD_L - PAD_R;
  const innerH = height - PAD_T - PAD_B;
  const safeMax = Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : 4;

  const layout = useMemo(() => {
    const n = points.length;
    const pts: Pt[] = points.map(([, gpa], i) => ({
      x: PAD_L + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW),
      y: PAD_T + (1 - Math.max(0, Math.min(1, gpa / safeMax))) * innerH,
    }));
    const line = smoothPath(pts);
    const last = pts[pts.length - 1];
    const area =
      pts.length > 0 && last
        ? `${line} L ${last.x.toFixed(2)} ${(PAD_T + innerH).toFixed(2)} L ${PAD_L} ${(PAD_T + innerH).toFixed(2)} Z`
        : '';
    const labels = points.map(([label]) => (label.length > 8 ? `${label.slice(0, 7)}…` : label));
    return { pts, line, area, labels };
  }, [points, innerW, innerH, safeMax]);

  const drawProgress = useSharedValue(reducedMotion ? 1 : 0);
  useEffect(() => {
    if (reducedMotion) {
      drawProgress.value = 1;
      return;
    }
    drawProgress.value = 0;
    drawProgress.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) });
  }, [drawProgress, layout.line, reducedMotion]);

  const animatedLineProps = useAnimatedProps(() => ({
    strokeDashoffset: 4000 * (1 - drawProgress.value),
  }));

  const gridValues = [1, 2, 3, 4].map((i) => (safeMax * i) / 4);
  const lineColor = theme.colors.chartLine;
  const areaEndColor = theme.colors.chartPoint;
  const dotStroke = theme.colors.card;

  if (points.length === 0) return null;

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <Svg width={chartWidth} height={height} accessibilityElementsHidden>
        <Defs>
          <SvgGradient id="trendLine" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={lineColor} />
            <Stop offset="100%" stopColor={areaEndColor} />
          </SvgGradient>
          <SvgGradient id="trendArea" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={lineColor} stopOpacity={0.22} />
            <Stop offset="100%" stopColor={lineColor} stopOpacity={0.02} />
          </SvgGradient>
        </Defs>

        {/* gridlines */}
        {gridValues.map((v) => {
          const y = PAD_T + (1 - v / safeMax) * innerH;
          return (
            <Line
              key={`grid-${v}`}
              x1={PAD_L}
              x2={chartWidth - PAD_R}
              y1={y}
              y2={y}
              stroke={theme.colors.chartGrid}
              strokeWidth={1}
              strokeDasharray="3 5"
            />
          );
        })}
        {gridValues.map((v) => {
          const y = PAD_T + (1 - v / safeMax) * innerH;
          return (
            <SvgText
              key={`lbl-${v}`}
              x={PAD_L - 8}
              y={y + 3}
              fill={theme.colors.textSecondary}
              fontSize={10}
              textAnchor="end"
              fontFamily={theme.fonts.medium}
            >
              {Number.isInteger(v * 10) ? v.toFixed(1) : v.toFixed(2)}
            </SvgText>
          );
        })}

        {/* area + line */}
        <Path d={layout.area} fill="url(#trendArea)" />
        <AnimatedPath
          d={layout.line}
          fill="none"
          stroke="url(#trendLine)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray="4000"
          animatedProps={animatedLineProps}
        />

        {/* dots */}
        {layout.pts.map((p, i) => {
          const isSel = selected === i;
          return (
            <Circle
              key={`dot-${i}`}
              cx={p.x}
              cy={p.y}
              r={isSel ? 6 : 4.5}
              fill={isSel ? lineColor : dotStroke}
              stroke={lineColor}
              strokeWidth={2.5}
            />
          );
        })}

        {/* x labels */}
        {layout.labels.map((label, i) => {
          const p = layout.pts[i];
          if (!p) return null;
          const step = points.length > 6 ? Math.ceil(points.length / 6) : 1;
          if (points.length > 6 && i % step !== 0 && i !== points.length - 1) return null;
          return (
            <SvgText
              key={`x-${i}`}
              x={p.x}
              y={height - 8}
              fill={theme.colors.textSecondary}
              fontSize={10}
              textAnchor="middle"
              fontFamily={theme.fonts.medium}
            >
              {label}
            </SvgText>
          );
        })}
      </Svg>

      {/* touch targets + tooltip overlay */}
      <View pointerEvents="box-none" style={styles.touchLayer}>
        {layout.pts.map((p, i) => {
          const gpa = points[i]?.[1];
          if (gpa === undefined) return null;
          return (
            <Pressable
              key={`touch-${i}`}
              onPress={() => setSelected((prev) => (prev === i ? null : i))}
              accessibilityRole="button"
              accessibilityLabel={`${points[i]?.[0] ?? ''}: GPA ${gpa.toFixed(2)}. Tap for details.`}
              style={[styles.touchDot, { left: p.x, top: p.y }]}
            />
          );
        })}
        {selected !== null
          ? (() => {
              const p = layout.pts[selected];
              const item = points[selected];
              if (!p || !item) return null;
              const [label, gpa] = item;
              const tooltipLeft = Math.max(54, Math.min(chartWidth - 54, p.x));
              return (
                <View
                  pointerEvents="none"
                  style={[styles.tooltip, { left: tooltipLeft - 54, top: Math.max(2, p.y - 52) }]}
                >
                  <Text
                    style={[styles.tooltipName, { fontFamily: theme.fonts.semiBold }]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                  <Text style={[styles.tooltipGpa, { fontFamily: theme.fonts.bold }]}>
                    {gpa.toFixed(2)}
                  </Text>
                </View>
              );
            })()
          : null}
      </View>

      <Text
        style={[styles.note, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
      >
        {`Fixed 0–${safeMax.toFixed(1)} scale · tap a point for details`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    width: '100%',
  },
  touchLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  touchDot: {
    position: 'absolute',
    width: 40,
    height: 40,
    marginLeft: -20,
    marginTop: -20,
    borderRadius: 20,
  },
  tooltip: {
    position: 'absolute',
    width: 108,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(25, 24, 42, 0.94)',
  },
  tooltipName: {
    color: '#F4F3FA',
    fontSize: 10,
  },
  tooltipGpa: {
    color: '#FFFFFF',
    fontSize: 15,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  note: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
});
