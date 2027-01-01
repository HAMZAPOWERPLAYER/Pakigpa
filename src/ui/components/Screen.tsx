import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, interpolate } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/**
 * Screen scaffold: safe-area padding, themed background and a staggered
 * fade + slide entrance animation for direct children.
 *
 * The entrance is automatically disabled (content renders at its final
 * state) when the user enables "reduce motion" at the system level.
 */

interface ScreenProps {
  children: React.ReactNode;
  /** Disable the entrance animation entirely (for sheets/modals/forms). */
  noAnimation?: boolean;
  /** Stagger base delay in ms. */
  delay?: number;
  /** Optional override for the root container style. */
  style?: StyleProp<ViewStyle>;
}

export function Screen({ children, noAnimation = false, delay = 0, style }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const animateEntrance = !noAnimation && !reducedMotion;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.colors.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
        style,
      ]}
    >
      {noAnimation ? (
        children
      ) : (
        <EntranceGroup delay={delay} animate={animateEntrance}>
          {children}
        </EntranceGroup>
      )}
    </View>
  );
}

function EntranceGroup({
  children,
  delay,
  animate,
}: {
  children: React.ReactNode;
  delay: number;
  animate: boolean;
}) {
  const items = React.Children.toArray(children);
  return (
    <>
      {items.map((child, index) => (
        <EntranceItem key={index} index={index} delay={delay} animate={animate}>
          {child}
        </EntranceItem>
      ))}
    </>
  );
}

const STAGGER_MS = 70;
const DURATION_MS = 340;

function EntranceItem({
  children,
  index,
  delay,
  animate,
}: {
  children: React.ReactNode;
  index: number;
  delay: number;
  animate: boolean;
}) {
  // Start at the final state when motion is disabled so content is never
  // stuck at opacity 0 if the accessibility query resolves after mount.
  const progress = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(
      delay + index * STAGGER_MS,
      withTiming(1, { duration: DURATION_MS }),
    );
  }, [progress, index, delay, animate]);

  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: interpolate(progress.value, [0, 1], [14, 0]) }],
  }));

  return <Animated.View style={animated}>{children}</Animated.View>;
}

export const screenStyles = StyleSheet.create({
  content: {
    flex: 1,
  },
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
