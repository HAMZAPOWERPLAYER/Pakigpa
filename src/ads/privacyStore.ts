import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { parsePrivacyChoice, toUnityDecision, type PrivacyChoice } from './privacyChoices';
import { publishUnityPrivacyDecision } from './unityRuntime';

// Separate from academic settings and backup payloads.
const KEY = 'pakigpa.unity-privacy.v1';
let current: PrivacyChoice | null = null;
let loaded = false;
const listeners = new Set<() => void>();
function notify() { listeners.forEach((listener) => listener()); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

export function watchAdPrivacyExpiry(): () => void {
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active' && current && !parsePrivacyChoice(current)) {
      current = null;
      publishUnityPrivacyDecision(null);
      notify();
      void AsyncStorage.removeItem(KEY).catch(() => undefined);
    }
  });
  return () => sub.remove();
}

export async function loadAdPrivacy(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    current = raw ? parsePrivacyChoice(JSON.parse(raw)) : null;
  } catch { current = null; }
  publishUnityPrivacyDecision(current ? toUnityDecision(current) : null);
  loaded = true;
  notify();
}

export async function saveAdPrivacy(choice: PrivacyChoice): Promise<void> {
  // Stop requests immediately while persisting, including on refusal.
  publishUnityPrivacyDecision(null);
  current = null;
  notify();
  try {
    await AsyncStorage.removeItem(KEY);
    await AsyncStorage.setItem(KEY, JSON.stringify(choice));
  } catch (error) {
    // Do not restore an older permission in this session.
    throw error;
  }
  current = choice;
  loaded = true;
  publishUnityPrivacyDecision(toUnityDecision(choice));
  notify();
}

export function useAdPrivacy() {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
export function useAdPrivacyLoaded() {
  return useSyncExternalStore(subscribe, () => loaded, () => false);
}
