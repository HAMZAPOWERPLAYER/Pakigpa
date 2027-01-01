import React, { useCallback } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { Mail, Phone, Share2, Star, GraduationCap } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { SettingsRow } from '@/ui/components/SettingsRow';
import { useTheme } from '@/hooks/useTheme';
import { shareText } from '@/lib/export';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.hamzapowerplayer.pakigpa';
const SUPPORT_EMAIL = 'hamzapowerplayer.global@gmail.com';
const SUPPORT_PHONE_TEL = '+923129584661';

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

  return (
    <Screen>
      <Header title="Developer Support" subtitle="We usually reply within a day" />
      <View style={styles.body}>
        <Card style={styles.heroCard}>
          <View style={[styles.avatar, { backgroundColor: theme.colors.accentSoft }]}>
            <GraduationCap size={34} color={theme.colors.accent} />
          </View>
          <Text style={[styles.developerName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
            HAMZA
          </Text>
          <Text style={[styles.developerSub, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
            Developer, PakiGPA
          </Text>
        </Card>

        <Card style={styles.contactCard}>
          <SettingsRow
            label={SUPPORT_EMAIL}
            sublabel="Email support — fastest response"
            icon={<Mail size={18} color={theme.colors.accent} />}
            onPress={onContactEmail}
          />
          <SettingsRow
            label="+92 312 9584661"
            sublabel="Call or WhatsApp"
            icon={<Phone size={18} color={theme.colors.accent} />}
            onPress={onContactPhone}
          />
        </Card>

        <Card style={styles.contactCard}>
          <SettingsRow
            label="Rate PakiGPA"
            sublabel="Open the Play Store listing"
            icon={<Star size={18} color={theme.colors.accent} />}
            onPress={onRateApp}
          />
          <SettingsRow
            label="Share PakiGPA"
            sublabel="Send the app link to a friend"
            icon={<Share2 size={18} color={theme.colors.accent} />}
            onPress={onShareApp}
          />
        </Card>

        <Text style={[styles.footNote, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
          When reporting an issue, please include your university, grading scale, and a screenshot of the
          semester so the fix can be verified against your official table.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: 16,
  },
  heroCard: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  developerName: {
    fontSize: 20,
  },
  developerSub: {
    fontSize: 13,
    marginTop: 2,
  },
  contactCard: {
    marginTop: 14,
    paddingTop: 6,
    paddingBottom: 6,
  },
  footNote: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 18,
  },
});
