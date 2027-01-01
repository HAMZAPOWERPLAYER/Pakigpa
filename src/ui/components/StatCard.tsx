import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { SurfaceCard } from './SurfaceCard';

export type StatCardTone = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
  tone?: StatCardTone;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Compact metric card: label + prominent value + optional hint/icon. */
export function StatCard({ label, value, hint, icon, tone = 'default', style, testID }: StatCardProps) {
  const theme = useTheme();

  const valueColor = (() => {
    switch (tone) {
      case 'accent':
        return theme.colors.accent;
      case 'success':
        return theme.colors.success;
      case 'warning':
        return theme.colors.warning;
      case 'danger':
        return theme.colors.danger;
      default:
        return theme.colors.textPrimary;
    }
  })();

  const iconBg = (() => {
    switch (tone) {
      case 'accent':
        return theme.colors.accentSoft;
      case 'success':
        return theme.colors.successSoft;
      case 'warning':
        return theme.colors.warningSoft;
      case 'danger':
        return theme.colors.dangerSoft;
      default:
        return theme.colors.surfaceMuted;
    }
  })();

  return (
    <SurfaceCard
      style={style}
      testID={testID}
      accessibilityLabel={`${label}: ${value}${hint ? `. ${hint}` : ''}`}
    >
      <View style={styles.topRow}>
        <Text
          style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
          numberOfLines={2}
        >
          {label}
        </Text>
        {icon ? (
          <View style={[styles.iconChip, { backgroundColor: iconBg }]}>{icon}</View>
        ) : null}
      </View>
      <Text
        style={[styles.value, { color: valueColor, fontFamily: theme.fonts.bold }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
      {hint ? (
        <Text
          style={[styles.hint, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
          numberOfLines={2}
        >
          {hint}
        </Text>
      ) : null}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  iconChip: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 24,
    lineHeight: 30,
    marginTop: 8,
    fontVariant: ['tabular-nums'],
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
});
