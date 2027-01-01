import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '@/hooks/useTheme';
import { palette } from '@/lib/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface TrendChartProps {
  /** GPA per semester in chronological order. */
  points: readonly (readonly [label: string, gpa: number])[];
  height?: number;
  /** Maximum GPA supported by the active grading scale (default 4). */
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

/**
 * Designer-grade GPA trend: smooth bezier curve with gradient area fill,
 * animated draw-in, scale-aware 0..maxPoints axis, and tappable dots with a
 * tooltip. Pure react-native-svg — no chart library, fully theme-aware.
 */
export function TrendChart({ points, height = 220, maxPoints = 4 }: TrendChartProps) {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const chartWidth = Math.max(240, windowWidth - 32 - 32);
  const [selected, setSelected] = useState<number | null>(null);

  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = chartWidth - padL - padR;
  const innerH = height - padT - padB;
  const safeMax = Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : 4;

  const layout = useMemo(() => {
    const n = points.length;
    const pts: Pt[] = points.map(([, gpa], i) => ({
      x: padL + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW),
      y: padT + (1 - Math.max(0, Math.min(1, gpa / safeMax))) * innerH,
    }));
    const line = smoothPath(pts);
    const last = pts[pts.length - 1];
    const area =
      pts.length > 0 && last
        ? `${line} L ${last.x.toFixed(2)} ${(padT + innerH).toFixed(2)} L ${padL} ${(padT + innerH).toFixed(2)} Z`
        : '';
    const labels = points.map(([label]) => (label.length > 8 ? `${label.slice(0, 7)}…` : label));
    return { pts, line, area, labels };
  }, [points, innerW, innerH, padL, padT, safeMax]);

  const drawProgress = useSharedValue(0);
  useEffect(() => {
    drawProgress.value = 0;
    drawProgress.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) });
  }, [drawProgress, layout.line]);

  const animatedLineProps = useAnimatedProps(() => ({
    strokeDashoffset: 4000 * (1 - drawProgress.value),
  }));

  const gridValues = [1, 2, 3, 4].map((i) => (safeMax * i) / 4);
  const lineColor = theme.isDark ? '#7C74F2' : palette.indigo500;
  const dotStroke = theme.colors.card;

  if (points.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Svg width={chartWidth} height={height} accessibilityElementsHidden>
        <Defs>
          <SvgGradient id="trendLine" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={lineColor} />
            <Stop offset="100%" stopColor={palette.teal400} />
          </SvgGradient>
          <SvgGradient id="trendArea" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={lineColor} stopOpacity={0.22} />
            <Stop offset="100%" stopColor={lineColor} stopOpacity={0.02} />
          </SvgGradient>
        </Defs>

        {/* gridlines */}
        {gridValues.map((v) => {
          const y = padT + (1 - v / safeMax) * innerH;
          return (
            <Line
              key={v}
              x1={padL}
              x2={chartWidth - padR}
              y1={y}
              y2={y}
              stroke={theme.colors.cardBorder}
              strokeWidth={1}
              strokeDasharray="3 5"
            />
          );
        })}
        {gridValues.map((v) => {
          const y = padT + (1 - v / safeMax) * innerH;
          return (
            <SvgText
              key={`lbl-${v}`}
              x={padL - 8}
              y={y + 3}
              fill={theme.colors.textTertiary}
              fontSize={9}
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
              fill={theme.colors.textTertiary}
              fontSize={9}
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
              accessibilityLabel={`${points[i]?.[0] ?? ''}: GPA ${gpa.toFixed(2)}`}
              style={[styles.touchDot, { left: p.x, top: p.y }]}
            />
          );
        })}
        {selected !== null ? (
          (() => {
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
                <Text style={[styles.tooltipName, { fontFamily: theme.fonts.semiBold }]} numberOfLines={1}>
                  {label}
                </Text>
                <Text style={[styles.tooltipGpa, { fontFamily: theme.fonts.bold }]}>{gpa.toFixed(2)}</Text>
              </View>
            );
          })()
        ) : null}
      </View>

      <Text style={[styles.note, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
        Fixed 0–{safeMax.toFixed(1)} scale · tap a point for details
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  touchLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  touchDot: {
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
    backgroundColor: 'rgba(30, 30, 46, 0.92)',
  },
  tooltipName: {
    color: '#F5F5F7',
    fontSize: 10,
  },
  tooltipGpa: {
    color: '#FFFFFF',
    fontSize: 15,
    marginTop: 1,
  },
  note: {
    fontSize: 11,
    marginTop: 2,
    alignSelf: 'flex-start',
  },
});
