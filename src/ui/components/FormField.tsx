import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

export interface FormFieldProps {
  label?: string;
  /** Shows a required marker after the label. */
  required?: boolean;
  error?: string | null;
  helper?: string | null;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Form layout primitive: label (with optional required marker), control,
 * then an inline error or helper line. Pair with `TextField`, `SelectField`
 * or custom controls.
 */
export function FormField({
  label,
  required = false,
  error,
  helper,
  children,
  style,
  testID,
}: FormFieldProps) {
  const theme = useTheme();
  const hasError = typeof error === 'string' && error.length > 0;

  return (
    <View style={[styles.wrap, style]} testID={testID}>
      {label ? (
        <Text
          style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
        >
          {label}
          {required ? (
            <Text style={{ color: theme.colors.danger }} accessibilityLabel="required">
              {' *'}
            </Text>
          ) : null}
        </Text>
      ) : null}
      {children}
      {hasError ? (
        <Text
          style={[styles.message, { color: theme.colors.danger, fontFamily: theme.fonts.medium }]}
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : helper ? (
        <Text
          style={[styles.message, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
        >
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 6,
  },
  message: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
});
