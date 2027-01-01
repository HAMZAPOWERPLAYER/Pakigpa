import React, { useEffect } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface AppScreenProps {
  children: React.ReactNode;
  /** Wrap content in a keyboard-aware scroll view. */
  scroll?: boolean;
  /** Disable the single fade-in transition. */
  noAnimation?: boolean;
  /** contentContainerStyle for scroll mode; content style otherwise. */
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Part 5 screen scaffold: themed background, safe-area padding, optional
 * scrolling and a single restrained fade. Unlike `Screen`, it never staggers
 * individual children, so scroll views keep correct flex/height behavior.
 */
export function AppScreen({
  children,
  scroll = false,
  noAnimation = false,
  contentContainerStyle,
  style,
  testID,
}: AppScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const animate = !noAnimation && !reducedMotion;

  const opacity = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    opacity.value = animate ? withTiming(1, { duration: 240 }) : 1;
  }, [animate, opacity]);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View
      testID={testID}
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
      <Animated.View style={[styles.flex, fadeStyle]}>
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, contentContainerStyle]}>{children}</View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
});
