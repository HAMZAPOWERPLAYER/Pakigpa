import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  /** Trailing action (e.g. "See all" button). */
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Consistent section heading row with optional subtitle and action. */
export function SectionHeader({ title, subtitle, action, style, testID }: SectionHeaderProps) {
  const theme = useTheme();
  return (
    <View style={[styles.row, style]} testID={testID}>
      <View style={styles.texts}>
        <Text
          style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.subtitle, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 22,
    marginBottom: 10,
  },
  texts: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 17,
    lineHeight: 23,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  action: {
    flexShrink: 0,
  },
});
