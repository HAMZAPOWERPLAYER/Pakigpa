import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, interpolate } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';

/**
 * Screen scaffold: safe-area padding, themed background and a staggered
 * fade + slide entrance animation for direct children.
 */

interface ScreenProps {
  children: React.ReactNode;
  /** Disable the entrance animation (for sheets/modals). */
  noAnimation?: boolean;
  /** Stagger base delay in ms. */
  delay?: number;
}

export function Screen({ children, noAnimation = false, delay = 0 }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.colors.background, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      {noAnimation ? (
        children
      ) : (
        <EntranceGroup delay={delay}>{children}</EntranceGroup>
      )}
    </View>
  );
}

function EntranceGroup({ children, delay }: { children: React.ReactNode; delay: number }) {
  const items = React.Children.toArray(children);
  return (
    <>
      {items.map((child, index) => (
        <EntranceItem key={index} index={index} delay={delay}>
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
}: {
  children: React.ReactNode;
  index: number;
  delay: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay + index * STAGGER_MS,
      withTiming(1, { duration: DURATION_MS }),
    );
  }, [progress, index, delay]);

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
