import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { IconButton } from './IconButton';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Accessibility label override (defaults to the title). */
  accessibilityLabel?: string;
  children: React.ReactNode;
  /** Optional fixed footer (e.g. action buttons), rendered below the scroll area. */
  footer?: React.ReactNode;
  testID?: string;
}

/**
 * Bottom-anchored sheet with a scrim, drag handle, optional title/close,
 * scrollable body, optional footer, safe-area padding and keyboard
 * avoidance. Respects reduced motion (no slide animation).
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  accessibilityLabel,
  children,
  footer,
  testID,
}: BottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  const bodyMaxHeight = Math.round(windowHeight * 0.68);

  return (
    <Modal
      transparent
      visible={visible}
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
      accessibilityViewIsModal
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.flex} pointerEvents="box-none">
          <Pressable
            style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
            onPress={onClose}
            accessibilityLabel="Close sheet"
            accessibilityRole="button"
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border,
                paddingBottom: 12 + insets.bottom,
              },
            ]}
            accessibilityViewIsModal
            accessibilityLabel={accessibilityLabel ?? title}
            testID={testID}
          >
            <View
              style={[styles.handle, { backgroundColor: theme.colors.borderStrong }]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <View style={styles.header}>
              {title ? (
                <Text
                  style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                  accessibilityRole="header"
                  numberOfLines={2}
                >
                  {title}
                </Text>
              ) : (
                <View style={styles.headerSpacer} />
              )}
              <IconButton
                icon={<X size={20} color={theme.colors.textPrimary} />}
                accessibilityLabel="Close sheet"
                onPress={onClose}
                variant="plain"
                size={40}
              />
            </View>
            <ScrollView
              style={[styles.body, { maxHeight: bodyMaxHeight }]}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    maxHeight: '92%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  headerSpacer: {
    flex: 1,
  },
  title: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    paddingBottom: 8,
  },
  footer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
