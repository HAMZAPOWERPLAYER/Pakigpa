import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

interface ModalSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Accessibility label for the sheet container. */
  accessibilityLabel?: string;
}

/** Centered modal sheet with themed scrim; scrim tap closes. */
export function ModalSheet({ visible, onClose, children, accessibilityLabel }: ModalSheetProps) {
  const theme = useTheme();
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.scrim, { backgroundColor: theme.colors.overlay }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close sheet"
          accessibilityRole="button"
        />
        <View
          accessibilityLabel={accessibilityLabel}
          style={[styles.sheet, { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder }]}
        >
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  sheet: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    maxHeight: '80%',
  },
});
