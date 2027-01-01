import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { TriangleAlert } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Centered, accessible error presentation with an optional retry action. */
export function ErrorState({
  title = 'Something went wrong',
  message = 'Please try again. Your data stays saved on this device.',
  onRetry,
  retryLabel = 'Try again',
  icon,
  style,
  testID,
}: ErrorStateProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.wrap, style]}
      accessibilityRole="alert"
      accessibilityLabel={`${title}. ${message}`}
      testID={testID}
    >
      <View style={[styles.iconWrap, { backgroundColor: theme.colors.dangerSoft }]}>
        {icon ?? <TriangleAlert size={30} color={theme.colors.danger} />}
      </View>
      <Text
        style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
      >
        {title}
      </Text>
      <Text
        style={[styles.message, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
      >
        {message}
      </Text>
      {onRetry ? (
        <Button
          label={retryLabel}
          onPress={onRetry}
          variant="primary"
          size="md"
          style={styles.retry}
          accessibilityHint="Retry the failed action"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 28,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  retry: {
    marginTop: 20,
  },
});
