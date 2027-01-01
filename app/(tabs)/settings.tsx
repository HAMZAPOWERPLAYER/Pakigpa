import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronRight,
  Download,
  FileText,
  GraduationCap,
  HardDrive,
  LifeBuoy,
  Mail,
  Monitor,
  Moon,
  Phone,
  RotateCcw,
  Scale,
  Share2,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  Upload,
  Vibrate,
} from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card, SectionTitle } from '@/ui/components/Card';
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

interface RowProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
  danger?: boolean;
  chevron?: boolean;
  trailing?: React.ReactNode;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Unified settings row: 56pt minimum height, themed icon badge, optional
 * busy spinner / chevron / custom trailing control. Renders a Pressable only
 * when an onPress handler is provided (e.g. the haptics Switch row).
 */
function GroupRow({
  icon,
  title,
  subtitle,
  onPress,
  disabled = false,
  busy = false,
  danger = false,
  chevron = false,
  trailing,
  accessibilityLabel,
  testID,
}: RowProps) {
  const theme = useTheme();
  const inactive = disabled || busy;

  const body = (
    <>
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: danger ? theme.colors.dangerSoft : theme.colors.accentSoft },
        ]}
      >
        {icon}
      </View>
      <View style={styles.rowText}>
        <Text
          style={[
            styles.rowTitle,
            {
              color: danger ? theme.colors.danger : theme.colors.textPrimary,
              fontFamily: theme.fonts.medium,
            },
          ]}
          allowFontScaling
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.rowSub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            allowFontScaling
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {busy ? <ActivityIndicator size="small" color={danger ? theme.colors.danger : theme.colors.accent} /> : null}
      {!busy && trailing ? trailing : null}
      {!busy && !trailing && chevron ? (
        <ChevronRight size={17} color={theme.colors.textTertiary} />
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} testID={testID}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy }}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        {
          opacity: inactive ? (busy ? 1 : 0.5) : pressed ? 0.72 : 1,
        },
      ]}
    >
      {body}
    </Pressable>
  );
}

function RowDivider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.colors.cardBorder }]} />;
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

  const anyBusy = backupBusy || restoreBusy || safetyBusy;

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
        'This replaces all programs, semesters, courses and settings on this device with the selected backup. Your current data is automatically saved as a safety copy first.',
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
      'This replaces your current data with the safety copy saved before your last restore. Your current data will also be kept as a new safety copy.',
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
      'This permanently deletes every program, semester, course and custom scale, and resets all settings. This cannot be undone. Export a backup first if you want to keep a copy.',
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

  const renderThemeIcon = (value: ThemePreference, color: string) => {
    if (value === 'light') return <Sun size={15} color={color} />;
    if (value === 'dark') return <Moon size={15} color={color} />;
    return <Monitor size={15} color={color} />;
  };

  return (
    <Screen>
      <Header title="Settings" subtitle={`PakiGPA · v${version}`} noBack />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ------------------------------------------------ Appearance */}
        <SectionTitle title="Appearance" />
        <Card>
          <Text
            style={[styles.fieldLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}
          >
            Theme
          </Text>
          <View
            style={[styles.themeTrack, { backgroundColor: theme.colors.inputBg }]}
            accessibilityRole="radiogroup"
            accessibilityLabel="Theme preference"
          >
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
                    styles.themeSegment,
                    selected ? { backgroundColor: theme.colors.accent } : null,
                  ]}
                >
                  {renderThemeIcon(opt.value, selected ? theme.colors.accentOn : theme.colors.textSecondary)}
                  <Text
                    style={[
                      styles.themeLabel,
                      {
                        color: selected ? theme.colors.accentOn : theme.colors.textSecondary,
                        fontFamily: theme.fonts.medium,
                      },
                    ]}
                    allowFontScaling
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.themeHintRow}>
            <Text
              style={[styles.themeHint, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
              allowFontScaling
            >
              System follows your device appearance.
            </Text>
          </View>

          <RowDivider />

          <GroupRow
            icon={<Vibrate size={19} color={theme.colors.accent} />}
            title="Haptic feedback"
            subtitle="Vibration on key interactions"
            trailing={
              <Switch
                value={app.settings.hapticsEnabled}
                onValueChange={(value) => {
                  void persistSettings({ hapticsEnabled: value });
                }}
                trackColor={{ false: theme.colors.skeleton, true: theme.colors.accent }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Haptic feedback"
              />
            }
          />
        </Card>

        {/* ------------------------------------------------ Academic */}
        <SectionTitle title="Academic" />
        <Card style={styles.groupCard}>
          <GroupRow
            icon={<GraduationCap size={19} color={theme.colors.accent} />}
            title="Programs & degrees"
            subtitle="Multi-degree tracking and the active program"
            chevron
            onPress={() => router.push('/degrees')}
          />
          <RowDivider />
          <GroupRow
            icon={<Scale size={19} color={theme.colors.accent} />}
            title="Grading scales"
            subtitle="University tables and the custom scale builder"
            chevron
            onPress={() => router.push('/scales')}
          />
        </Card>

        {/* ------------------------------------------ Backup & Restore */}
        <SectionTitle title="Backup & Restore" />
        <Card style={styles.groupCard}>
          <GroupRow
            icon={<Download size={19} color={theme.colors.accent} />}
            title={backupBusy ? 'Preparing backup…' : 'Back up data'}
            subtitle={backupSublabel(app.settings.lastBackupAt)}
            busy={backupBusy}
            disabled={anyBusy}
            onPress={() => {
              void onBackup();
            }}
            testID="settings-backup"
          />
          <RowDivider />
          <GroupRow
            icon={<Upload size={19} color={theme.colors.accent} />}
            title={restoreBusy ? 'Working with backup…' : 'Restore from backup'}
            subtitle="Import a previously exported JSON backup"
            busy={restoreBusy}
            disabled={anyBusy}
            onPress={() => {
              void onRestore();
            }}
            testID="settings-restore"
          />
          {hasSafety ? (
            <>
              <RowDivider />
              <GroupRow
                icon={<RotateCcw size={19} color={theme.colors.accent} />}
                title={safetyBusy ? 'Restoring safety copy…' : 'Restore previous data'}
                subtitle="Undo your last restore with the on-device safety copy"
                busy={safetyBusy}
                disabled={anyBusy}
                onPress={onRestoreSafety}
                testID="settings-restore-safety"
              />
            </>
          ) : null}
          <View style={styles.inlineNote}>
            <ShieldCheck size={14} color={theme.colors.secondary} style={styles.inlineNoteIcon} />
            <Text
              style={[styles.inlineNoteText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
              allowFontScaling
            >
              Restoring replaces current data. PakiGPA keeps an automatic safety copy on this device before every
              restore.
            </Text>
          </View>
        </Card>

        {/* ------------------------------------------------ Support */}
        <SectionTitle title="Support" />
        <Card style={styles.groupCard}>
          <GroupRow
            icon={<LifeBuoy size={19} color={theme.colors.accent} />}
            title="Help & Support"
            subtitle="Contact the developer or report an issue"
            chevron
            onPress={() => router.push('/support')}
          />
          <RowDivider />
          <GroupRow
            icon={<Mail size={19} color={theme.colors.accent} />}
            title={SUPPORT_EMAIL}
            subtitle="Email support"
            onPress={onContactEmail}
            accessibilityLabel={`Email support at ${SUPPORT_EMAIL}`}
          />
          <RowDivider />
          <GroupRow
            icon={<Phone size={19} color={theme.colors.accent} />}
            title={SUPPORT_PHONE}
            subtitle="Call or WhatsApp"
            onPress={onContactPhone}
            accessibilityLabel={`Call or WhatsApp ${SUPPORT_PHONE}`}
          />
          <RowDivider />
          <GroupRow
            icon={<Star size={19} color={theme.colors.accent} />}
            title="Rate PakiGPA"
            subtitle="Open the Play Store listing"
            onPress={onRateApp}
          />
          <RowDivider />
          <GroupRow
            icon={<Share2 size={19} color={theme.colors.accent} />}
            title="Share PakiGPA"
            subtitle="Send the app link to a friend"
            onPress={onShareApp}
          />
        </Card>

        {/* ------------------------------------------------ About */}
        <SectionTitle title="About" />
        <Card>
          <View style={styles.aboutRow}>
            <LinearGradient
              colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.aboutBadge}
            >
              <GraduationCap size={24} color="#FFFFFF" />
            </LinearGradient>
            <View style={styles.aboutTextWrap}>
              <Text
                style={[styles.aboutTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                allowFontScaling
              >
                PakiGPA v{version}
              </Text>
              <Text
                style={[styles.aboutSub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                allowFontScaling
              >
                Made with care by HAMZA POWERPLAYER
              </Text>
            </View>
          </View>
          <RowDivider />
          <GroupRow
            icon={<FileText size={19} color={theme.colors.accent} />}
            title="Terms & Conditions"
            chevron
            onPress={() => router.push('/legal/terms')}
          />
          <RowDivider />
          <GroupRow
            icon={<ShieldCheck size={19} color={theme.colors.accent} />}
            title="Advertising privacy"
            subtitle="Manage advertising and personalization choices"
            chevron
            onPress={() => router.push('/ad-privacy')}
          />
          <RowDivider />
          <GroupRow
            icon={<ShieldCheck size={19} color={theme.colors.accent} />}
            title="Privacy Policy"
            chevron
            onPress={() => router.push('/legal/privacy')}
          />
        </Card>

        {/* --------------------------------------------- Danger Zone */}
        <View
          style={styles.dangerHeader}
          accessibilityRole="header"
        >
          <Trash2 size={16} color={theme.colors.danger} />
          <Text
            style={[styles.dangerHeaderText, { color: theme.colors.danger, fontFamily: theme.fonts.semiBold }]}
            allowFontScaling
          >
            Danger Zone
          </Text>
        </View>
        <Card style={[styles.dangerCard, { borderColor: theme.colors.danger }]}>
          <GroupRow
            icon={<Trash2 size={19} color={theme.colors.danger} />}
            title="Clear all data"
            subtitle="Delete everything stored on this device and reset settings"
            danger
            disabled={anyBusy}
            onPress={confirmClearAll}
            testID="settings-clear-all"
          />
          <View style={styles.dangerNote}>
            <Text
              style={[styles.dangerNoteText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
              allowFontScaling
            >
              This permanently removes all programs, semesters, courses and custom scales. Consider exporting a backup
              first.
            </Text>
          </View>
        </Card>

        <View style={styles.footerNote}>
          <HardDrive size={16} color={theme.colors.textSecondary} />
          <Text
            style={[styles.footerText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            allowFontScaling
          >
            Your grades and courses are stored only on this device. Export a JSON backup before switching phones or
            resetting this one.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  groupCard: {
    paddingTop: 4,
    paddingBottom: 4,
  },
  fieldLabel: {
    fontSize: 13,
    marginBottom: 9,
    paddingHorizontal: 2,
  },
  themeTrack: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 14,
  },
  themeSegment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  themeLabel: {
    fontSize: 13,
  },
  themeHintRow: {
    paddingHorizontal: 2,
    paddingTop: 8,
    paddingBottom: 4,
  },
  themeHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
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
  inlineNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingHorizontal: 4,
    paddingTop: 10,
    paddingBottom: 6,
  },
  inlineNoteIcon: {
    marginTop: 2,
  },
  inlineNoteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  aboutBadge: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboutTextWrap: {
    flex: 1,
  },
  aboutTitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  aboutSub: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  dangerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  dangerHeaderText: {
    fontSize: 16,
  },
  dangerCard: {
    borderWidth: 1,
  },
  dangerNote: {
    paddingHorizontal: 4,
    paddingTop: 2,
    paddingBottom: 6,
  },
  dangerNoteText: {
    fontSize: 12,
    lineHeight: 18,
  },
  footerNote: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 22,
  },
  footerText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
});
