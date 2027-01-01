import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { MIN_TOUCH_TARGET } from '@/lib/theme';
import { hapticLight, hapticMedium } from '@/lib/haptics';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  /** Trigger medium haptic (major actions). Default true. */
  strongHaptic?: boolean;
  /** Stretch to the parent width. */
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  strongHaptic = true,
  fullWidth = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  const colors = (() => {
    switch (variant) {
      case 'primary':
        return { bg: theme.colors.accent, fg: theme.colors.accentOn, border: 'transparent' as const };
      case 'secondary':
        return { bg: theme.colors.accentSoft, fg: theme.colors.accent, border: 'transparent' as const };
      case 'outline':
        return {
          bg: theme.colors.card,
          fg: theme.colors.textPrimary,
          border: theme.colors.borderStrong,
        };
      case 'danger':
        return { bg: theme.colors.dangerSoft, fg: theme.colors.danger, border: 'transparent' as const };
      case 'ghost':
      default:
        return { bg: 'transparent' as const, fg: theme.colors.textPrimary, border: theme.colors.cardBorder };
    }
  })();

  const minHeight = size === 'lg' ? 54 : MIN_TOUCH_TARGET;
  const fontSize = size === 'lg' ? 16 : size === 'sm' ? 14 : 15;
  const paddingH = size === 'lg' ? 24 : size === 'sm' ? 16 : 20;
  const radius = size === 'lg' ? 16 : 14;

  return (
    <Pressable
      onPress={() => {
        if (disabled || loading) return;
        if (strongHaptic) hapticMedium();
        else hapticLight();
        onPress();
      }}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          minHeight,
          paddingHorizontal: paddingH,
          borderRadius: radius,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          transform: !reducedMotion && pressed ? [{ scale: 0.97 }] : undefined,
        },
        fullWidth ? styles.fullWidth : null,
        size === 'lg' && !fullWidth ? styles.baseLg : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <View style={styles.inner}>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text
            style={{ color: colors.fg, fontFamily: theme.fonts.semiBold, fontSize }}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  baseLg: {
    alignSelf: 'stretch',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: 8,
  },
});
