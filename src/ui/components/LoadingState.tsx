import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

export interface LoadingStateProps {
  label?: string;
  /** Center with generous vertical space (default true). */
  fullScreen?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Centered loading indicator with an optional label. */
export function LoadingState({ label = 'Loading…', fullScreen = true, style, testID }: LoadingStateProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.wrap, fullScreen ? styles.fullScreen : styles.inline, style]}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      testID={testID}
    >
      <ActivityIndicator size="large" color={theme.colors.accent} />
      {label ? (
        <Text
          style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  fullScreen: {
    flex: 1,
    paddingVertical: 64,
  },
  inline: {
    paddingVertical: 28,
  },
  label: {
    marginTop: 14,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
