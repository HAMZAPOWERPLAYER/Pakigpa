import React from 'react';
import { StyleSheet, Text, View, type ViewStyle, type StyleProp } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Accessibility label for the whole card. */
  accessibilityLabel?: string;
  /** Applies the elevation/shadow system (light mode only). */
  elevated?: boolean;
  testID?: string;
}

export function Card({ children, style, accessibilityLabel, elevated = false, testID }: CardProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      testID={testID}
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
      <Text
        style={[styles.sectionText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
        accessibilityRole="header"
      >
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
      style={[styles.chip, { backgroundColor: theme.colors.surfaceMuted }]}
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text
        style={[styles.chipValue, { color, fontFamily: theme.fonts.bold }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
      <Text
        style={[styles.chipLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
        numberOfLines={1}
      >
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
    gap: 12,
  },
  sectionText: {
    fontSize: 16,
    flexShrink: 1,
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
    lineHeight: 15,
    marginTop: 2,
  },
});
