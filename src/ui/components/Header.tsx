import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { hapticLight } from '@/lib/haptics';

interface HeaderProps {
  title: string;
  subtitle?: string;
  /** Hides the back chevron (for root screens). */
  noBack?: boolean;
  right?: React.ReactNode;
}

export function Header({ title, subtitle, noBack = false, right }: HeaderProps) {
  const theme = useTheme();
  const router = useRouter();

  return (
    <View style={styles.row}>
      <View style={styles.left}>
        {!noBack ? (
          <Pressable
            onPress={() => {
              hapticLight();
              router.back();
            }}
            style={[styles.backButton, { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder }]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
          >
            <ChevronLeft size={22} color={theme.colors.textPrimary} />
          </Pressable>
        ) : null}
        <View style={styles.titles}>
          <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]} numberOfLines={1}>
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
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titles: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
