import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import Markdown from 'react-native-markdown-display';

interface LegalScreenProps {
  /** Raw markdown document. */
  document: string;
  /** Title shown in the header (rendered by the route, not here). */
  title: string;
}

/**
 * Shared renderer for in-app legal pages: clean scrollable markdown,
 * themed typography, no external links required.
 */
export function LegalContent({ document: markdown, title }: LegalScreenProps) {
  const theme = useTheme();

  const mdStyles = useMemo(
    () =>
      ({
        heading1: {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.bold,
          fontSize: 22,
          marginBottom: 8,
        },
        heading2: {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.semiBold,
          fontSize: 16,
          marginTop: 18,
          marginBottom: 6,
        },
        body: {
          color: theme.colors.textSecondary,
          fontFamily: theme.fonts.regular,
          fontSize: 14,
          lineHeight: 22,
        },
        strong: {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.semiBold,
        },
        bullet_list_icon: {
          color: theme.colors.accent,
        },
        link: {
          color: theme.colors.accent,
          textDecorationLine: 'underline',
        },
        hr: {
          backgroundColor: theme.colors.cardBorder,
          marginVertical: 14,
        },
      }) as Record<string, object>,
    [theme],
  );

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={[styles.updated, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
        {title}
      </Text>
      <View accessibilityRole="text" accessibilityLabel={`${title} document`}>
        <Markdown style={mdStyles}>{markdown}</Markdown>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  updated: {
    fontSize: 12,
    marginBottom: 8,
  },
});
