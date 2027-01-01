import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

/** Parses "Fall 2025" / "Spring 2026" → season name, else null. */
function seasonOf(term: string): string | null {
  const t = term.toLowerCase();
  if (t.includes('fall') || t.includes('autumn')) return 'Fall';
  if (t.includes('spring')) return 'Spring';
  if (t.includes('summer')) return 'Summer';
  if (t.includes('winter')) return 'Winter';
  return null;
}

/**
 * Soft pill for a semester's term label ("Fall 2025") — tinted background,
 * high-contrast text, per the design system's "Soft Chips" component.
 */
export function TermBadge({ term }: { term: string }) {
  const theme = useTheme();
  const season = seasonOf(term);
  return (
    <View
      style={[styles.badge, { backgroundColor: theme.colors.secondarySoft }]}
      accessibilityRole="text"
      accessibilityLabel={`Term ${term}`}
    >
      <Text
        style={[styles.text, { color: theme.colors.secondaryStrong, fontFamily: theme.fonts.semiBold }]}
        numberOfLines={1}
      >
        {season ?? term}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    maxWidth: 150,
  },
  text: {
    fontSize: 11.5,
    lineHeight: 15,
  },
});
