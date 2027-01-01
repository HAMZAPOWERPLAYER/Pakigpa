import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  message: string;
  action?: React.ReactNode;
  /** Tighter spacing for use inside cards / short sections. */
  compact?: boolean;
  testID?: string;
}

/** Friendly empty state — never a blank screen. */
export function EmptyState({ icon, title, message, action, compact = false, testID }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.wrap, compact ? styles.wrapCompact : null]}
      accessibilityRole="text"
      accessibilityLabel={`${title}. ${message}`}
      testID={testID}
    >
      <View
        style={[
          styles.iconWrap,
          compact ? styles.iconWrapCompact : null,
          { backgroundColor: theme.colors.accentSoft },
        ]}
      >
        {icon}
      </View>
      <Text
        style={[
          styles.title,
          compact ? styles.titleCompact : null,
          { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.message,
          compact ? styles.messageCompact : null,
          { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
        ]}
      >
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
  wrapCompact: {
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  iconWrapCompact: {
    width: 56,
    height: 56,
    borderRadius: 18,
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  titleCompact: {
    fontSize: 16,
    lineHeight: 22,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  messageCompact: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  action: {
    marginTop: 20,
  },
});
