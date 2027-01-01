import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import Constants from 'expo-constants';
import {
  Database,
  Download,
  GraduationCap,
  Info,
  Mail,
  Phone,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card, SectionTitle } from '@/ui/components/Card';
import { SettingsRow } from '@/ui/components/SettingsRow';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { shareBackupJson, shareText, readBackupFile } from '@/lib/export';
import { backupPayloadSchema, normalizeBackupPayload } from '@/lib/validation';
import { hapticLight, hapticWarning } from '@/lib/haptics';
import type { AppSettings, ThemePreference } from '@/types';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.hamzapowerplayer.pakigpa';
const SUPPORT_EMAIL = 'hamzapowerplayer.global@gmail.com';
const SUPPORT_PHONE = '+92 312 9584661';
const SUPPORT_PHONE_TEL = '+923129584661';

function backupSublabel(lastBackupAt: string | null): string {
  if (!lastBackupAt) return 'Export everything as a JSON file';
  const date = new Date(lastBackupAt);
  if (Number.isNaN(date.getTime())) return 'Export everything as a JSON file';
  return `Last backup: ${date.toLocaleString()}`;
}

export default function SettingsScreen() {
  const theme = useTheme();
  const app = useApp();
  const router = useRouter();
  const [backupBusy, setBackupBusy] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [safetyBusy, setSafetyBusy] = useState(false);
  const [hasSafety, setHasSafety] = useState(false);

  useEffect(() => {
    let active = true;
    void app.hasSafetyBackup().then((present) => {
      if (active) setHasSafety(present);
    });
    return () => {
      active = false;
    };
  }, [app]);

  const themeOptions: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  const persistSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const result = await app.setSettings(patch);
      if (!result.success) {
        Alert.alert('Could not save setting', result.error.message);
        return false;
      }
      return true;
    },
    [app],
  );

  const onBackup = useCallback(async () => {
    setBackupBusy(true);
    try {
      await shareBackupJson(app.buildBackup());
      const stamped = await app.setSettings({ lastBackupAt: new Date().toISOString() });
      if (!stamped.success) {
        Alert.alert(
          'Backup created',
          'The backup file was shared, but the backup date could not be saved on this device.',
        );
      }
    } catch {
      Alert.alert('Backup failed', 'The backup file could not be created on this device.');
    } finally {
      setBackupBusy(false);
    }
  }, [app]);

  const onRestore = useCallback(async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    if (!asset) return;
    setRestoreBusy(true);
    try {
      const parsed: unknown = await readBackupFile(asset.uri);
      const validated = backupPayloadSchema.safeParse(parsed);
      if (!validated.success) {
        Alert.alert('Invalid backup', 'This file is not a valid PakiGPA backup. Nothing was changed.');
        return;
      }
      // Normalize old backups (pre-v1.1 fields, missing course order, stale
      // active-degree pointer) before asking for confirmation.
      const normalized = normalizeBackupPayload(validated.data);
      hapticWarning();
      Alert.alert(
        'Restore backup?',
        'This will replace all current data with the backup. A safety copy of your current data will be kept on this device.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                setRestoreBusy(true);
                try {
                  const applied = await app.applyBackup(normalized);
                  if (!applied.success) {
                    Alert.alert('Restore failed', applied.error.message);
                    return;
                  }
                  const s = applied.data;
                  setHasSafety(true);
                  const summary = `${s.degrees} program(s), ${s.semesters} semester(s), ${s.courses} course(s)`;
                  if (!s.settingsPersisted) {
                    Alert.alert(
                      'Restored with a warning',
                      `${summary} restored, but app preferences could not be saved on this device.`,
                    );
                  } else {
                    Alert.alert('Restore complete', `${summary} restored.`);
                  }
                } finally {
                  setRestoreBusy(false);
                }
              })();
            },
          },
        ],
      );
    } catch {
      Alert.alert('Restore failed', 'The file could not be read. Nothing was changed.');
    } finally {
      setRestoreBusy(false);
    }
  }, [app]);

  const onRestoreSafety = useCallback(() => {
    hapticWarning();
    Alert.alert(
      'Restore previous data?',
      'This replaces your current data with the on-device safety copy saved before your last restore. A safety copy of your current data will be kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore previous',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setSafetyBusy(true);
              try {
                const applied = await app.restoreSafetyBackup();
                if (!applied.success) {
                  Alert.alert('Restore failed', applied.error.message);
                  return;
                }
                const s = applied.data;
                const summary = `${s.degrees} program(s), ${s.semesters} semester(s), ${s.courses} course(s)`;
                if (!s.settingsPersisted) {
                  Alert.alert(
                    'Restored with a warning',
                    `${summary} restored, but app preferences could not be saved on this device.`,
                  );
                } else {
                  Alert.alert('Previous data restored', `${summary} restored.`);
                }
              } finally {
                setSafetyBusy(false);
              }
            })();
          },
        },
      ],
    );
  }, [app]);

  const confirmClearAll = useCallback(() => {
    hapticWarning();
    Alert.alert(
      'Clear all data?',
      'This will permanently delete every program, semester, course, and custom scale, and reset settings. This can\'t be undone. Consider exporting a backup first.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const result = await app.clearAllData();
              if (!result.success) {
                Alert.alert('Clear failed', result.error.message);
                return;
              }
              setHasSafety(false);
              Alert.alert('Done', 'All data has been cleared from this device.');
            })();
          },
        },
      ],
    );
  }, [app]);

  const onShareApp = useCallback(() => {
    void shareText(
      'PakiGPA — The smartest CGPA calculator for Pakistani university students. Track semesters, plan your CGPA and export transcripts: ' +
        PLAY_STORE_URL,
      'Share PakiGPA',
    ).catch(() => undefined);
  }, []);

  const onRateApp = useCallback(() => {
    Linking.openURL(PLAY_STORE_URL).catch(() => {
      Alert.alert('Could not open', 'The Play Store listing could not be opened on this device.');
    });
  }, []);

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

  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen>
      <Header title="Settings" subtitle={`PakiGPA · v${version}`} noBack />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SectionTitle title="Appearance" />
        <Card>
          <Text style={[styles.cardTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>Theme</Text>
          <View style={styles.segmentRow} accessibilityRole="radiogroup" accessibilityLabel="Theme preference">
            {themeOptions.map((opt) => {
              const selected = app.settings.themePreference === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    hapticLight();
                    void persistSettings({ themePreference: opt.value });
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${opt.label} theme`}
                  style={[
                    styles.segment,
                    {
                      backgroundColor: selected ? theme.colors.accent : 'transparent',
                      borderColor: selected ? theme.colors.accent : theme.colors.cardBorder,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: selected ? theme.colors.accentOn : theme.colors.textPrimary,
                      fontFamily: theme.fonts.medium,
                      fontSize: 13,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.switchRow}>
            <View style={styles.switchLabels}>
              <Text style={[styles.rowLabel, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                Haptic feedback
              </Text>
              <Text style={[styles.rowSub, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                Vibration on key interactions
              </Text>
            </View>
            <Switch
              value={app.settings.hapticsEnabled}
              onValueChange={(value) => {
                void persistSettings({ hapticsEnabled: value });
              }}
              trackColor={{ false: theme.colors.skeleton, true: theme.colors.accent }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Haptic feedback"
            />
          </View>
        </Card>

        <SectionTitle title="Academic" />
        <Card style={styles.groupCard}>
          <SettingsRow
            label="Programs & degrees"
            sublabel="Multi-degree tracking and active program"
            icon={<GraduationCap size={18} color={theme.colors.accent} />}
            onPress={() => router.push('/degrees')}
          />
          <SettingsRow
            label="Grading scales"
            sublabel="University tables and custom scale builder"
            icon={<ShieldCheck size={18} color={theme.colors.accent} />}
            onPress={() => router.push('/scales')}
          />
          <View style={styles.backupBlock}>
            <SettingsRow
              label={backupBusy ? 'Preparing backup…' : 'Backup data'}
              sublabel={backupSublabel(app.settings.lastBackupAt)}
              icon={backupBusy ? <ActivityIndicator size="small" color={theme.colors.accent} /> : <Download size={18} color={theme.colors.accent} />}
              onPress={() => {
                void onBackup();
              }}
            />
            <SettingsRow
              label={restoreBusy ? 'Reading file…' : 'Restore from backup'}
              sublabel="Import a previously exported JSON backup"
              icon={restoreBusy ? <ActivityIndicator size="small" color={theme.colors.accent} /> : <Upload size={18} color={theme.colors.accent} />}
              onPress={() => {
                void onRestore();
              }}
            />
            {hasSafety ? (
              <SettingsRow
                label={safetyBusy ? 'Restoring previous data…' : 'Restore previous data'}
                sublabel="Undo your last restore with the on-device safety copy"
                icon={safetyBusy ? <ActivityIndicator size="small" color={theme.colors.accent} /> : <Upload size={18} color={theme.colors.accent} />}
                onPress={() => {
                  if (!safetyBusy && !restoreBusy) onRestoreSafety();
                }}
              />
            ) : null}
          </View>
        </Card>

        <SectionTitle title="Developer Support" />
        <Card style={styles.groupCard}>
          <SettingsRow
            label="Developer Support"
            sublabel="Contact, rate the app, share"
            icon={<Info size={18} color={theme.colors.accent} />}
            onPress={() => router.push('/support')}
          />
          <View style={styles.supportHeader}>
            <Text style={[styles.supportName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
              HAMZA
            </Text>
          </View>
          <SettingsRow
            label={SUPPORT_EMAIL}
            sublabel="Email support"
            icon={<Mail size={18} color={theme.colors.accent} />}
            onPress={onContactEmail}
          />
          <SettingsRow
            label={SUPPORT_PHONE}
            sublabel="Call or WhatsApp"
            icon={<Phone size={18} color={theme.colors.accent} />}
            onPress={onContactPhone}
          />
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

        <SectionTitle title="About" />
        <Card>
          <View style={styles.aboutRow}>
            <Info size={18} color={theme.colors.accent} />
            <View style={styles.aboutTextWrap}>
              <Text style={[styles.aboutTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                PakiGPA v{version}
              </Text>
              <Text style={[styles.aboutSub, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                Made with care by HAMZA POWERPLAYER
              </Text>
            </View>
          </View>
          <View style={styles.legalDivider} />
          <SettingsRow
            label="Terms & Conditions"
            icon={<Database size={18} color={theme.colors.accent} />}
            onPress={() => router.push('/legal/terms')}
          />
          <SettingsRow
            label="Privacy Policy"
            icon={<ShieldCheck size={18} color={theme.colors.accent} />}
            onPress={() => router.push('/legal/privacy')}
          />
        </Card>

        <SectionTitle title="Data" />
        <Card style={styles.groupCard}>
          <SettingsRow
            label="Clear All Data"
            sublabel="Delete everything stored on this device"
            icon={<Trash2 size={18} color={theme.colors.danger} />}
            onPress={confirmClearAll}
            danger
          />
        </Card>

        <Text style={[styles.footer, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
          Your grades and courses are stored on this device. Export a backup before switching devices.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  cardTitle: {
    fontSize: 15,
    marginBottom: 10,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabels: {
    flex: 1,
    paddingRight: 12,
  },
  rowLabel: {
    fontSize: 15,
  },
  rowSub: {
    fontSize: 12,
    marginTop: 1,
  },
  groupCard: {
    paddingTop: 6,
    paddingBottom: 6,
  },
  backupBlock: {},
  supportHeader: {
    paddingTop: 8,
    paddingLeft: 4,
    paddingBottom: 2,
  },
  supportName: {
    fontSize: 15,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  aboutTextWrap: {
    flex: 1,
  },
  aboutTitle: {
    fontSize: 15,
  },
  aboutSub: {
    fontSize: 12,
    marginTop: 2,
  },
  legalDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'transparent',
    marginVertical: 2,
  },
  footer: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 20,
  },
});
