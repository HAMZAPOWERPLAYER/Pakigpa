import React, { useCallback, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { preloadUnityInterstitial, showUnityInterstitial, useUnityPrivacyDecision } from '@/ads/unityRuntime';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bug,
  ChevronRight,
  Clock,
  GraduationCap,
  Mail,
  Phone,
  Share2,
  Star,
} from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card, SectionTitle } from '@/ui/components/Card';
import { useTheme } from '@/hooks/useTheme';
import { shareText } from '@/lib/export';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.hamzapowerplayer.pakigpa';
const SUPPORT_EMAIL = 'hamzapowerplayer.global@gmail.com';
const SUPPORT_PHONE = '+92 312 9584661';
const SUPPORT_PHONE_TEL = '+923129584661';

interface SupportRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
  accessibilityLabel?: string;
}

function SupportRow({ icon, title, subtitle, onPress, accessibilityLabel }: SupportRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.72 : 1 }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: theme.colors.accentSoft }]}>{icon}</View>
      <View style={styles.rowText}>
        <Text
          style={[styles.rowTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}
          allowFontScaling
        >
          {title}
        </Text>
        <Text
          style={[styles.rowSub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
          allowFontScaling
        >
          {subtitle}
        </Text>
      </View>
      <ChevronRight size={17} color={theme.colors.textTertiary} />
    </Pressable>
  );
}

function RowDivider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.colors.cardBorder }]} />;
}

/**
 * Developer Support — direct line to the developer.
 * Contact: HAMZA · hamzapowerplayer.global@gmail.com · +92 312 9584661
 */
export default function SupportScreen() {
  const theme = useTheme();

  const onContactEmail = useCallback(() => {
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('PakiGPA Support')}`).catch(() => {
      Alert.alert('Could not open', 'No email app is available on this device.');
    });
  }, []);

  const onContactPhone = useCallback(() => {
    Linking.openURL(`tel:${SUPPORT_PHONE_TEL}`).catch(() => {
      Alert.alert('Could not open', 'No phone app is available on this device.');
    });
  }, []);

  const onRateApp = useCallback(() => {
    Linking.openURL(PLAY_STORE_URL).catch(() => {
      Alert.alert('Could not open', 'The Play Store listing could not be opened on this device.');
    });
  }, []);

  const onShareApp = useCallback(() => {
    void shareText(
      'PakiGPA — A CGPA calculator for Pakistani university students. Free to use: ' +
        PLAY_STORE_URL,
      'Share PakiGPA',
    ).catch(() => undefined);
  }, []);

  const router = useRouter();
  const privacy = useUnityPrivacyDecision();
  useEffect(() => {
    if (privacy?.adsAllowed) void preloadUnityInterstitial();
  }, [privacy]);
  const onBack = useCallback(() => {
    router.back();
    // Only this explicit support-to-settings transition may show a ready ad.
    void showUnityInterstitial();
  }, [router]);

  const gradientColors: [string, string] = [theme.colors.gradientStart, theme.colors.gradientEnd];

  return (
    <Screen>
      <Header title="Help & Support" subtitle="We usually reply within a day" onBack={onBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Developer identity */}
        <Card style={styles.heroCard} elevated>
          <LinearGradient colors={gradientColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
            <GraduationCap size={32} color="#FFFFFF" />
          </LinearGradient>
          <Text
            style={[styles.developerName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
            allowFontScaling
          >
            HAMZA
          </Text>
          <Text
            style={[styles.developerSub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            allowFontScaling
          >
            Developer, PakiGPA
          </Text>
          <View style={[styles.replyChip, { backgroundColor: theme.colors.accentSoft }]}>
            <Clock size={13} color={theme.colors.accent} />
            <Text
              style={[styles.replyChipText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}
              allowFontScaling
            >
              Replies within a day
            </Text>
          </View>
        </Card>

        {/* Contact channels */}
        <SectionTitle title="Contact the developer" />
        <Card style={styles.groupCard}>
          <SupportRow
            icon={<Mail size={19} color={theme.colors.accent} />}
            title={SUPPORT_EMAIL}
            subtitle="Email support — fastest response"
            onPress={onContactEmail}
            accessibilityLabel={`Email support at ${SUPPORT_EMAIL}`}
          />
          <RowDivider />
          <SupportRow
            icon={<Phone size={19} color={theme.colors.accent} />}
            title={SUPPORT_PHONE}
            subtitle="Call or WhatsApp"
            onPress={onContactPhone}
            accessibilityLabel={`Call or WhatsApp ${SUPPORT_PHONE}`}
          />
        </Card>

        {/* Rate & share */}
        <SectionTitle title="Rate & share" />
        <Card style={styles.groupCard}>
          <SupportRow
            icon={<Star size={19} color={theme.colors.accent} />}
            title="Rate PakiGPA"
            subtitle="Open the Play Store listing"
            onPress={onRateApp}
          />
          <RowDivider />
          <SupportRow
            icon={<Share2 size={19} color={theme.colors.accent} />}
            title="Share PakiGPA"
            subtitle="Send the app link to a friend"
            onPress={onShareApp}
          />
        </Card>

        {/* Bug report checklist */}
        <SectionTitle title="Before you report an issue" />
        <Card>
          <View style={styles.bugHeader}>
            <View style={[styles.bugIcon, { backgroundColor: theme.colors.warningSoft }]}>
              <Bug size={18} color={theme.colors.warning} />
            </View>
            <Text
              style={[styles.bugTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
              allowFontScaling
            >
              Include these details so the fix can be verified
            </Text>
          </View>
          {[
            'Your university and the grading scale you selected.',
            'The semester or course involved.',
            'A screenshot of the semester screen.',
            'The steps you took before the issue appeared.',
          ].map((item) => (
            <View key={item} style={styles.checkRow}>
              <View style={[styles.checkDot, { backgroundColor: theme.colors.accent }]} />
              <Text
                style={[styles.checkText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                allowFontScaling
              >
                {item}
              </Text>
            </View>
          ))}
          <Text
            style={[styles.footNote, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            allowFontScaling
          >
            Reports checked against your official university table can be resolved much faster.
          </Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  heroCard: {
    alignItems: 'center',
    paddingVertical: 26,
    marginTop: 4,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  developerName: {
    fontSize: 21,
    letterSpacing: 0.4,
  },
  developerSub: {
    fontSize: 13,
    marginTop: 3,
  },
  replyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 13,
    paddingHorizontal: 12,
    minHeight: 30,
    borderRadius: 999,
  },
  replyChipText: {
    fontSize: 12,
  },
  groupCard: {
    paddingTop: 4,
    paddingBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingVertical: 9,
    paddingHorizontal: 2,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  rowText: {
    flex: 1,
    paddingRight: 10,
  },
  rowTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 51,
  },
  bugHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 12,
  },
  bugIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bugTitle: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 20,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    marginTop: 9,
  },
  checkDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginTop: 7,
  },
  checkText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
  },
  footNote: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 14,
  },
});
