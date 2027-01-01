import React, { useCallback, useMemo } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import Markdown from 'react-native-markdown-display';
import { Scale, ShieldCheck } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';

interface LegalScreenProps {
  /** Raw markdown document. */
  document: string;
  /** Title shown in the header and the in-body document hero. */
  title: string;
}

/**
 * Shared renderer for in-app legal pages.
 *
 * The route header already shows the document title, and the markdown body
 * starts with an H1 of the same name, so the leading H1 is lifted into the
 * styled hero below to avoid reading the same heading three times.
 */
export function LegalContent({ document: markdown, title }: LegalScreenProps) {
  const theme = useTheme();
  const isPrivacy = /privacy/i.test(title);
  const HeroIcon = isPrivacy ? ShieldCheck : Scale;

  const body = useMemo(() => markdown.replace(/^\s*#\s+[^\n]*\n+/, ''), [markdown]);

  const handleLinkPress = useCallback((url: string): boolean => {
    // Return false: we handle the open ourselves so the markdown renderer
    // does not also call Linking.openURL for the same tap.
    Linking.openURL(url).catch(() => {
      Alert.alert('Could not open link', 'This link could not be opened on this device.');
    });
    return false;
  }, []);

  const mdStyles = useMemo(
    () =>
      ({
        body: {
          color: theme.colors.textSecondary,
          fontFamily: theme.fonts.regular,
          fontSize: 15,
          lineHeight: 24,
        },
        heading1: {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.bold,
          fontSize: 24,
          lineHeight: 31,
          marginTop: 4,
          marginBottom: 12,
        },
        heading2: {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.semiBold,
          fontSize: 18,
          lineHeight: 25,
          marginTop: 24,
          marginBottom: 8,
        },
        heading3: {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.semiBold,
          fontSize: 16,
          lineHeight: 22,
          marginTop: 18,
          marginBottom: 6,
        },
        heading4: {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.semiBold,
          fontSize: 15,
          lineHeight: 21,
          marginTop: 14,
          marginBottom: 4,
        },
        paragraph: {
          marginTop: 0,
          marginBottom: 12,
          fontSize: 15,
          lineHeight: 24,
          color: theme.colors.textSecondary,
        },
        strong: {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.semiBold,
        },
        em: {
          fontStyle: 'italic',
        },
        link: {
          color: theme.colors.accent,
          textDecorationLine: 'underline',
          textDecorationColor: theme.colors.accent,
        },
        bullet_list: {
          marginTop: 2,
          marginBottom: 12,
        },
        ordered_list: {
          marginTop: 2,
          marginBottom: 12,
        },
        list_item: {
          marginVertical: 3,
        },
        bullet_list_icon: {
          color: theme.colors.accent,
          fontSize: 16,
          lineHeight: 24,
        },
        bullet_list_content: {
          color: theme.colors.textSecondary,
          fontFamily: theme.fonts.regular,
          fontSize: 15,
          lineHeight: 24,
        },
        ordered_list_icon: {
          color: theme.colors.accent,
          fontFamily: theme.fonts.semiBold,
          fontSize: 15,
          lineHeight: 24,
        },
        ordered_list_content: {
          color: theme.colors.textSecondary,
          fontFamily: theme.fonts.regular,
          fontSize: 15,
          lineHeight: 24,
        },
        code_inline: {
          backgroundColor: theme.colors.inputBg,
          color: theme.colors.textPrimary,
          borderRadius: 6,
          paddingHorizontal: 5,
          paddingVertical: 1,
          fontSize: 13,
        },
        code_block: {
          backgroundColor: theme.colors.inputBg,
          borderRadius: 10,
          padding: 12,
          marginVertical: 8,
        },
        fence: {
          backgroundColor: theme.colors.inputBg,
          borderRadius: 10,
          padding: 12,
          marginVertical: 8,
        },
        blockquote: {
          backgroundColor: theme.colors.inputBg,
          borderLeftColor: theme.colors.accent,
          borderLeftWidth: 3,
          borderRadius: 8,
          paddingHorizontal: 12,
          paddingVertical: 8,
          marginVertical: 10,
        },
        hr: {
          backgroundColor: theme.colors.cardBorder,
          height: StyleSheet.hairlineWidth,
          marginVertical: 16,
        },
        table: {
          borderWidth: 1,
          borderColor: theme.colors.cardBorder,
          borderRadius: 10,
          marginVertical: 10,
        },
        th: {
          padding: 8,
          backgroundColor: theme.colors.inputBg,
        },
        td: {
          padding: 8,
        },
      }) as Record<string, object>,
    [theme],
  );

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.hero}>
        <View style={[styles.heroBadge, { backgroundColor: theme.colors.accentSoft }]}>
          <HeroIcon size={22} color={theme.colors.accent} />
        </View>
        <View style={styles.heroText}>
          <Text
            style={[styles.heroEyebrow, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}
            allowFontScaling
          >
            LEGAL DOCUMENT
          </Text>
          <Text
            accessibilityRole="header"
            style={[styles.heroTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
            allowFontScaling
          >
            {title}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.docCard,
          { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder },
        ]}
      >
        <Markdown style={mdStyles} onLinkPress={handleLinkPress}>
          {body}
        </Markdown>
      </View>

      <View style={[styles.footerNote, { backgroundColor: theme.colors.inputBg }]}>
        <ShieldCheck size={16} color={theme.colors.secondary} style={styles.footerIcon} />
        <Text
          style={[styles.footerText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
          allowFontScaling
        >
          You can reopen this document any time from the About section in Settings. Contact the developer if
          anything is unclear.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 48,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 4,
    paddingTop: 8,
    paddingBottom: 14,
  },
  heroBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    flex: 1,
  },
  heroEyebrow: {
    fontSize: 10.5,
    letterSpacing: 1.4,
    marginBottom: 2,
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 28,
  },
  docCard: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 14,
  },
  footerIcon: {
    marginTop: 2,
  },
  footerText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
  },
});
