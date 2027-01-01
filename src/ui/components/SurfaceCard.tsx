import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/hooks/useTheme';

export type SurfaceCardTone = 'default' | 'muted' | 'accent' | 'gradient';

export interface SurfaceCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** iOS-style elevation shadow (light mode only; dark uses border contrast). */
  elevated?: boolean;
  /** Surface treatment. `gradient` uses the controlled indigo/violet gradient. */
  tone?: SurfaceCardTone;
  /** When provided the whole card becomes an accessible button. */
  onPress?: () => void;
  testID?: string;
}

/**
 * Part 5 surface primitive. One card language for default, muted, accent
 * and the controlled GPA gradient. Optionally pressable.
 */
export function SurfaceCard({
  children,
  style,
  accessibilityLabel,
  elevated = false,
  tone = 'default',
  onPress,
  testID,
}: SurfaceCardProps) {
  const theme = useTheme();

  const backgroundColor =
    tone === 'muted'
      ? theme.colors.surfaceMuted
      : tone === 'accent'
        ? theme.colors.accentSoft
        : theme.colors.card;

  const cardStyle: ViewStyle = {
    backgroundColor: tone === 'gradient' ? 'transparent' : backgroundColor,
    borderColor: tone === 'gradient' ? 'transparent' : theme.colors.border,
  };

  const content = (
    <>
      {tone === 'gradient' ? (
        <LinearGradient
          colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientFill}
          pointerEvents="none"
        />
      ) : null}
      {children}
    </>
  );

  const baseStyle = [
    styles.card,
    cardStyle,
    elevated && !theme.isDark ? theme.shadows.card : null,
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={({ pressed }) => [...baseStyle, pressed ? styles.pressed : null]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={baseStyle}
    >
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    overflow: 'hidden',
  },
  gradientFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  pressed: {
    opacity: 0.94,
  },
});
