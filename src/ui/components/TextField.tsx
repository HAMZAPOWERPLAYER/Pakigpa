import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

interface TextFieldProps extends TextInputProps {
  /** Optional label above the input (omitted in dense grids). */
  label?: string;
  error?: string | null;
  helper?: string | null;
  containerStyle?: ViewStyle;
}

/** Labeled text input with inline error messaging — invalid input is never silent. */
export function TextField({ label, error, helper, containerStyle, style, ...inputProps }: TextFieldProps) {
  const theme = useTheme();
  const hasError = typeof error === 'string' && error.length > 0;

  return (
    <View style={containerStyle}>
      {label ? (
        <Text
          style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
          accessibilityRole="text"
        >
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={theme.colors.textTertiary}
        accessibilityLabel={label}
        {...inputProps}
        style={[
          styles.input,
          {
            backgroundColor: theme.colors.inputBg,
            borderColor: hasError ? theme.colors.danger : theme.colors.cardBorder,
            color: theme.colors.textPrimary,
            fontFamily: theme.fonts.regular,
          },
          style,
        ]}
      />
      {hasError ? (
        <Text
          style={[styles.error, { color: theme.colors.danger, fontFamily: theme.fonts.medium }]}
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : helper ? (
        <Text style={[styles.helper, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    marginBottom: 6,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  error: {
    fontSize: 12,
    marginTop: 6,
  },
  helper: {
    fontSize: 12,
    marginTop: 6,
  },
});
