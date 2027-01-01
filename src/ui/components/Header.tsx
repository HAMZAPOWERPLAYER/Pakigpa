import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { hapticLight } from '@/lib/haptics';
import { MIN_TOUCH_TARGET } from '@/lib/theme';

export interface HeaderProps {
  title: string;
  subtitle?: string;
  /** Small uppercase label above the title (Part 5 AppHeader). */
  eyebrow?: string;
  /** Hides the back chevron (for root screens). */
  noBack?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
  testID?: string;
}

export function Header({ title, subtitle, eyebrow, noBack = false, onBack, right, testID }: HeaderProps) {
  const theme = useTheme();
  const router = useRouter();

  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.left}>
        {!noBack ? (
          <Pressable
            onPress={() => {
              hapticLight();
              if (onBack) onBack();
              else router.back();
            }}
            style={({ pressed }) => [
              styles.backButton,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.borderStrong,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            accessibilityHint="Returns to the previous screen"
            hitSlop={4}
          >
            <ChevronLeft size={24} color={theme.colors.textPrimary} />
          </Pressable>
        ) : null}
        <View style={styles.titles}>
          {eyebrow ? (
            <Text
              style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}
              numberOfLines={1}
            >
              {eyebrow.toUpperCase()}
            </Text>
          ) : null}
          <Text
            style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
            numberOfLines={2}
            accessibilityRole="header"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[styles.subtitle, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    minHeight: 56,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  backButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titles: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
});
