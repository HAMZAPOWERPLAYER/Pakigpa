import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { MIN_TOUCH_TARGET } from '@/lib/theme';
import { hapticSelection } from '@/lib/haptics';
import { ModalSheet } from './ModalSheet';
import { FormField } from './FormField';

export interface SelectFieldOption {
  label: string;
  value: string;
  description?: string;
}

export interface SelectFieldProps {
  label?: string;
  value: string | null;
  options: readonly SelectFieldOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string | null;
  helper?: string | null;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Generic labeled select: a tappable field that opens an accessible option
 * sheet. For grading scales specifically, prefer the richer `GradePicker`.
 */
export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  error,
  helper,
  disabled = false,
  accessibilityLabel,
  testID,
}: SelectFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = React.useState(false);
  const hasError = typeof error === 'string' && error.length > 0;
  const selected = options.find((o) => o.value === value) ?? null;
  const display = selected?.label ?? placeholder;

  const field = (
    <Pressable
      onPress={() => {
        if (disabled) return;
        hapticSelection();
        setOpen(true);
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (label ? `${label}: ${display}` : display)}
      accessibilityState={{ expanded: open, disabled }}
      testID={testID}
      style={({ pressed }) => [
        styles.field,
        {
          backgroundColor: theme.colors.inputBg,
          borderColor: hasError ? theme.colors.danger : theme.colors.borderStrong,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.value,
          {
            color: selected ? theme.colors.textPrimary : theme.colors.textSecondary,
            fontFamily: selected ? theme.fonts.semiBold : theme.fonts.regular,
          },
        ]}
        numberOfLines={1}
      >
        {display}
      </Text>
      <ChevronDown size={18} color={theme.colors.textSecondary} />
    </Pressable>
  );

  return (
    <FormField label={label} error={error} helper={helper}>
      {field}
      <ModalSheet
        visible={open}
        onClose={() => setOpen(false)}
        accessibilityLabel={label ? `Select ${label}` : 'Select an option'}
      >
        <Text
          style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
          accessibilityRole="header"
        >
          {label ? `Select ${label}` : 'Select an option'}
        </Text>
        <View style={styles.options}>
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <Pressable
                key={option.value}
                onPress={() => {
                  hapticSelection();
                  onChange(option.value);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  option.description ? `${option.label}. ${option.description}` : option.label
                }
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.option,
                  {
                    backgroundColor: isSelected ? theme.colors.accentSoft : theme.colors.inputBg,
                    borderColor: isSelected ? theme.colors.accent : theme.colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View style={styles.optionText}>
                  <Text
                    style={[
                      styles.optionLabel,
                      {
                        color: isSelected ? theme.colors.accent : theme.colors.textPrimary,
                        fontFamily: isSelected ? theme.fonts.semiBold : theme.fonts.medium,
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {option.label}
                  </Text>
                  {option.description ? (
                    <Text
                      style={[
                        styles.optionDescription,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                      ]}
                      numberOfLines={2}
                    >
                      {option.description}
                    </Text>
                  ) : null}
                </View>
                {isSelected ? <Check size={18} color={theme.colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ModalSheet>
    </FormField>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  value: {
    fontSize: 15,
    flexShrink: 1,
  },
  sheetTitle: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 14,
  },
  options: {
    gap: 8,
  },
  option: {
    minHeight: MIN_TOUCH_TARGET + 4,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionText: {
    flex: 1,
    minWidth: 0,
  },
  optionLabel: {
    fontSize: 15,
    lineHeight: 21,
  },
  optionDescription: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
});
