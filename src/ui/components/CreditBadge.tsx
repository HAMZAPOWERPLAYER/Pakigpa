import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { BookOpen } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { formatCreditHours } from './formatters';

export interface CreditBadgeProps {
  credits: number;
  /** Optional override for the visible label (defaults to "3 cr"). */
  label?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Neutral credit-hours pill with a book glyph. */
export function CreditBadge({ credits, label, style, testID }: CreditBadgeProps) {
  const theme = useTheme();
  const text = label ?? `${formatCreditHours(credits)} cr`;
  return (
    <View
      style={[styles.badge, { backgroundColor: theme.colors.surfaceMuted }, style]}
      accessibilityRole="text"
      accessibilityLabel={`${formatCreditHours(credits)} credit hours`}
      testID={testID}
    >
      <BookOpen size={12} color={theme.colors.textSecondary} />
      <Text
        style={[styles.text, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}
        numberOfLines={1}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11.5,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
});
