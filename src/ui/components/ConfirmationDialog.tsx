import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { MIN_TOUCH_TARGET } from '@/lib/theme';
import { ModalSheet } from './ModalSheet';

export interface ConfirmationDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Solid destructive confirm button (e.g. delete). */
  destructive?: boolean;
  /** Shows a spinner on the confirm button and blocks dismissal. */
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  testID?: string;
}

/**
 * Accessible confirmation dialog built on `ModalSheet`. While `loading` is
 * true the scrim/cancel cannot dismiss the dialog (the operation is running).
 */
export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  testID,
}: ConfirmationDialogProps) {
  const theme = useTheme();

  const confirmBg = destructive ? theme.colors.danger : theme.colors.accent;
  // Dark danger is a light red; use the dark background as its label color
  // so the button keeps AA contrast in dark mode.
  const confirmFg = destructive
    ? theme.isDark
      ? theme.colors.background
      : theme.colors.accentOn
    : theme.colors.accentOn;

  return (
    <ModalSheet
      visible={visible}
      onClose={loading ? () => undefined : onCancel}
      accessibilityLabel={title}
      testID={testID}
    >
      <Text
        style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {message ? (
        <Text
          style={[styles.message, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
        >
          {message}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={onCancel}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
          style={({ pressed }) => [
            styles.button,
            styles.cancelButton,
            {
              borderColor: theme.colors.borderStrong,
              backgroundColor: theme.colors.card,
              opacity: loading ? 0.5 : pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text
            style={[styles.cancelText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
            numberOfLines={1}
          >
            {cancelLabel}
          </Text>
        </Pressable>

        <Pressable
          onPress={onConfirm}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={confirmLabel}
          accessibilityState={{ disabled: loading, busy: loading }}
          style={({ pressed }) => [
            styles.button,
            styles.confirmButton,
            {
              backgroundColor: confirmBg,
              opacity: loading ? 0.85 : pressed ? 0.88 : 1,
            },
          ]}
        >
          {loading ? (
            <ActivityIndicator color={confirmFg} size="small" />
          ) : (
            <Text
              style={[styles.confirmText, { color: confirmFg, fontFamily: theme.fonts.semiBold }]}
              numberOfLines={1}
            >
              {confirmLabel}
            </Text>
          )}
        </Pressable>
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 18,
    lineHeight: 24,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  button: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    borderWidth: 1,
  },
  confirmButton: {},
  cancelText: {
    fontSize: 15,
  },
  confirmText: {
    fontSize: 15,
  },
});
