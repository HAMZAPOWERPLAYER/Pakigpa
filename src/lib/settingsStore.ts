import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppSettings, BackupPayload } from '@/types';
import { DEFAULT_SETTINGS } from '@/types';
import { backupPayloadSchema, normalizeBackupPayload, settingsSchema } from './validation';

/**
 * Settings persistence on AsyncStorage, always validated on read.
 * Corrupt or missing data falls back to defaults — never a crash.
 */

const SETTINGS_KEY = 'pakigpa.settings.v1';

/**
 * Pre-restore safety copy: the complete on-device snapshot written before a
 * restore replaces the database. Stored under a separate key so it never
 * alters `pakigpa.settings.v1` or the backup format.
 */
const SAFETY_BACKUP_KEY = 'pakigpa.safety-backup.v1';

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (raw === null) return DEFAULT_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    const result = settingsSchema.safeParse(parsed);
    if (!result.success) {
      console.warn('[PakiGPA] stored settings failed schema validation — resetting to defaults');
      return DEFAULT_SETTINGS;
    }
    // settingsSchema allows an absent lastBackupAt (restore compat with
    // pre-v1.1 backups); normalize to the required AppSettings shape.
    return { ...result.data, lastBackupAt: result.data.lastBackupAt ?? null };
  } catch (error) {
    console.warn('[PakiGPA] stored settings unreadable — resetting to defaults:', error);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Persists validated settings. Returns true only when storage accepted the
 * write; callers can surface failures instead of assuming success.
 */
export async function saveSettings(settings: AppSettings): Promise<boolean> {
  // Validate before writing so storage can never hold an invalid shape.
  const result = settingsSchema.safeParse(settings);
  if (!result.success) {
    console.warn('[PakiGPA] refused to persist invalid settings');
    return false;
  }
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(result.data));
    return true;
  } catch (error) {
    // Storage write failures (quota, corruption) must never crash the app
    // or reject into a void'ed caller; the failure is logged and reported
    // to callers so UI can stay honest.
    console.error('[PakiGPA] settings persist failed:', error);
    return false;
  }
}

export async function clearSettings(): Promise<boolean> {
  try {
    await AsyncStorage.removeItem(SETTINGS_KEY);
    return true;
  } catch (error) {
    console.error('[PakiGPA] settings clear failed:', error);
    return false;
  }
}

/**
 * Saves a raw safety copy of the current data before a destructive restore.
 * Validation is deliberately deferred to load/restore time so a pre-existing
 * legacy inconsistency in on-device data can never block a user from
 * restoring a valid backup.
 */
export async function saveSafetyBackup(payload: BackupPayload): Promise<boolean> {
  try {
    await AsyncStorage.setItem(SAFETY_BACKUP_KEY, JSON.stringify(payload));
    return true;
  } catch (error) {
    console.error('[PakiGPA] safety backup persist failed:', error);
    return false;
  }
}

/** Loads and normalizes the pre-restore safety copy, or null if unavailable. */
export async function loadSafetyBackup(): Promise<BackupPayload | null> {
  try {
    const raw = await AsyncStorage.getItem(SAFETY_BACKUP_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    const validated = backupPayloadSchema.safeParse(parsed);
    if (!validated.success) return null;
    return normalizeBackupPayload(validated.data);
  } catch (error) {
    console.warn('[PakiGPA] safety backup unreadable:', error);
    return null;
  }
}

export async function hasSafetyBackup(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(SAFETY_BACKUP_KEY)) !== null;
  } catch {
    return false;
  }
}

export async function clearSafetyBackup(): Promise<boolean> {
  try {
    await AsyncStorage.removeItem(SAFETY_BACKUP_KEY);
    return true;
  } catch (error) {
    console.error('[PakiGPA] safety backup clear failed:', error);
    return false;
  }
}
