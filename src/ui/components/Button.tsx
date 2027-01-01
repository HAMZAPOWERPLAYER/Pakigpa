import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { MIN_TOUCH_TARGET } from '@/lib/theme';
import { hapticLight, hapticMedium } from '@/lib/haptics';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  /** Trigger medium haptic (major actions). Default true. */
  strongHaptic?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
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
  accessibilityLabel,
  style,
}: ButtonProps) {
  const theme = useTheme();

  const colors = (() => {
    switch (variant) {
      case 'primary':
        return { bg: theme.colors.accent, fg: theme.colors.accentOn, border: 'transparent' as const };
      case 'secondary':
        return { bg: theme.colors.accentSoft, fg: theme.colors.accent, border: 'transparent' as const };
      case 'danger':
        return { bg: theme.colors.dangerSoft, fg: theme.colors.danger, border: 'transparent' as const };
      case 'ghost':
      default:
        return { bg: 'transparent' as const, fg: theme.colors.textPrimary, border: theme.colors.cardBorder };
    }
  })();

  const minHeight = size === 'lg' ? 54 : MIN_TOUCH_TARGET;
  const fontSize = size === 'lg' ? 16 : 15;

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
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          minHeight,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        size === 'lg' ? styles.baseLg : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <View style={styles.inner}>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text style={{ color: colors.fg, fontFamily: theme.fonts.semiBold, fontSize }}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  baseLg: {
    borderRadius: 16,
    alignSelf: 'stretch',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 8,
  },
});
