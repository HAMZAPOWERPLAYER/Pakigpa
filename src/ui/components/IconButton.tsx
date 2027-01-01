import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { MIN_TOUCH_TARGET } from '@/lib/theme';
import { hapticLight } from '@/lib/haptics';

export type IconButtonVariant = 'plain' | 'filled' | 'tonal';

export interface IconButtonProps {
  icon: React.ReactNode;
  accessibilityLabel: string;
  onPress: () => void;
  variant?: IconButtonVariant;
  disabled?: boolean;
  /** Touch target diameter (default 44 — the minimum accessible size). */
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Square icon-only button with a guaranteed 44pt touch target. */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = 'plain',
  disabled = false,
  size = MIN_TOUCH_TARGET,
  style,
  testID,
}: IconButtonProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const dimension = Math.max(MIN_TOUCH_TARGET, size);

  const background =
    variant === 'filled'
      ? theme.colors.card
      : variant === 'tonal'
        ? theme.colors.accentSoft
        : 'transparent';
  const borderColor = variant === 'filled' ? theme.colors.borderStrong : 'transparent';

  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        hapticLight();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: background,
          borderColor,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
          transform: !reducedMotion && pressed ? [{ scale: 0.92 }] : undefined,
        },
        style,
      ]}
    >
      <View style={styles.icon}>{icon}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
