import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearSafetyBackup,
  clearSettings,
  hasSafetyBackup,
  loadSafetyBackup,
  loadSettings,
  saveSafetyBackup,
  saveSettings,
} from '../../src/lib/settingsStore';
import { DEFAULT_SETTINGS, type AppSettings, type BackupPayload } from '../../src/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const SETTINGS_KEY = 'pakigpa.settings.v1';
const SAFETY_KEY = 'pakigpa.safety-backup.v1';

const validSettings: AppSettings = {
  onboardingDone: true,
  themePreference: 'dark',
  activeDegreeId: 'deg-1',
  hapticsEnabled: false,
  legalAcknowledged: true,
  lastBackupAt: '2026-12-31T10:00:00.000Z',
};

const validBackup: BackupPayload = {
  app: 'PakiGPA',
  schemaVersion: 1,
  exportedAt: '2026-12-31T10:00:00.000Z',
  degrees: [],
  semesters: [],
  courses: [],
  customScales: [],
  settings: validSettings,
};

describe('settingsStore', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    await AsyncStorage.clear();
  });

  it('loads defaults when no settings are stored', async () => {
    await expect(loadSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it('normalizes legacy settings missing lastBackupAt to null', async () => {
    await AsyncStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        onboardingDone: true,
        themePreference: 'light',
        activeDegreeId: 'deg-1',
        hapticsEnabled: true,
        legalAcknowledged: true,
      }),
    );
    await expect(loadSettings()).resolves.toEqual({
      onboardingDone: true,
      themePreference: 'light',
      activeDegreeId: 'deg-1',
      hapticsEnabled: true,
      legalAcknowledged: true,
      lastBackupAt: null,
    });
  });

  it('falls back to defaults for corrupt or schema-invalid stored settings', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await AsyncStorage.setItem(SETTINGS_KEY, '{not json');
    await expect(loadSettings()).resolves.toEqual(DEFAULT_SETTINGS);

    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ themePreference: 'neon' }));
    await expect(loadSettings()).resolves.toEqual(DEFAULT_SETTINGS);
    expect(warn).toHaveBeenCalled();
  });

  it('persists valid settings and round-trips them', async () => {
    await expect(saveSettings(validSettings)).resolves.toBe(true);
    await expect(loadSettings()).resolves.toEqual(validSettings);
  });

  it('refuses to persist invalid settings without touching storage', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const invalid = { ...validSettings, themePreference: 'neon' } as unknown as AppSettings;
    await expect(saveSettings(invalid)).resolves.toBe(false);
    await expect(AsyncStorage.getItem(SETTINGS_KEY)).resolves.toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it('reports settings save and clear failures instead of throwing', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('quota exceeded'));
    await expect(saveSettings(validSettings)).resolves.toBe(false);

    jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('io failure'));
    await expect(clearSettings()).resolves.toBe(false);
    expect(errorSpy).toHaveBeenCalled();
  });

  it('clears stored settings', async () => {
    await saveSettings(validSettings);
    await expect(clearSettings()).resolves.toBe(true);
    await expect(loadSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it('saves, detects, loads and clears a valid safety backup', async () => {
    await expect(hasSafetyBackup()).resolves.toBe(false);
    await expect(loadSafetyBackup()).resolves.toBeNull();

    await expect(saveSafetyBackup(validBackup)).resolves.toBe(true);
    await expect(hasSafetyBackup()).resolves.toBe(true);
    // The fixture's active degree does not exist in its empty degree list,
    // so normalization repairs the stale pointer to null on load.
    await expect(loadSafetyBackup()).resolves.toEqual({
      ...validBackup,
      settings: { ...validSettings, activeDegreeId: null },
    });

    await expect(clearSafetyBackup()).resolves.toBe(true);
    await expect(hasSafetyBackup()).resolves.toBe(false);
    await expect(loadSafetyBackup()).resolves.toBeNull();
  });

  it('normalizes legacy safety backup payloads on load', async () => {
    const legacy = {
      ...validBackup,
      settings: {
        onboardingDone: true,
        themePreference: 'system',
        activeDegreeId: null,
        hapticsEnabled: true,
        legalAcknowledged: true,
      },
    };
    await AsyncStorage.setItem(SAFETY_KEY, JSON.stringify(legacy));
    const loaded = await loadSafetyBackup();
    expect(loaded?.settings.lastBackupAt).toBeNull();
  });

  it('returns null for corrupt, schema-invalid or unreadable safety backups', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await AsyncStorage.setItem(SAFETY_KEY, '{not json');
    await expect(loadSafetyBackup()).resolves.toBeNull();

    await AsyncStorage.setItem(SAFETY_KEY, JSON.stringify({ ...validBackup, app: 'OtherApp' }));
    await expect(loadSafetyBackup()).resolves.toBeNull();

    await AsyncStorage.setItem(SAFETY_KEY, JSON.stringify(validBackup));
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('storage read failed'));
    await expect(loadSafetyBackup()).resolves.toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it('reports safety backup storage failures honestly', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('quota exceeded'));
    await expect(saveSafetyBackup(validBackup)).resolves.toBe(false);

    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('storage read failed'));
    await expect(hasSafetyBackup()).resolves.toBe(false);

    jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('io failure'));
    await expect(clearSafetyBackup()).resolves.toBe(false);
    expect(errorSpy).toHaveBeenCalled();
  });
});
