import React from 'react';
import { StyleSheet, Text, View, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Accessibility label for the whole card. */
  accessibilityLabel?: string;
  /** Applies the elevation/shadow system (light mode only). */
  elevated?: boolean;
}

export function Card({ children, style, accessibilityLabel, elevated = false }: CardProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder },
        elevated && !theme.isDark ? theme.shadows.card : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

interface SectionTitleProps {
  title: string;
  action?: React.ReactNode;
}

export function SectionTitle({ title, action }: SectionTitleProps) {
  const theme = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
        {title}
      </Text>
      {action}
    </View>
  );
}

interface StatChipProps {
  label: string;
  value: string;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
}

export function StatChip({ label, value, tone = 'default' }: StatChipProps) {
  const theme = useTheme();
  const color = (() => {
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

  return (
    <View
      style={[styles.chip, { backgroundColor: theme.colors.inputBg }]}
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text style={[styles.chipValue, { color, fontFamily: theme.fonts.bold }]}>{value}</Text>
      <Text style={[styles.chipLabel, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  sectionText: {
    fontSize: 16,
  },
  chip: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: 84,
    alignItems: 'center',
  },
  chipValue: {
    fontSize: 18,
    lineHeight: 24,
  },
  chipLabel: {
    fontSize: 11,
    marginTop: 2,
  },
});
