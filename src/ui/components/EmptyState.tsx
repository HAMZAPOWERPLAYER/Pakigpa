import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  message: string;
  action?: React.ReactNode;
}

/** Friendly empty state — never a blank screen. */
export function EmptyState({ icon, title, message, action }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="text" accessibilityLabel={`${title}. ${message}`}>
      <View style={[styles.iconWrap, { backgroundColor: theme.colors.accentSoft }]}>{icon}</View>
      <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
        {title}
      </Text>
      <Text style={[styles.message, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
        {message}
      </Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  action: {
    marginTop: 20,
  },
});
