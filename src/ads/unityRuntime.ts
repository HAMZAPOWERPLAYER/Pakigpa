import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';
import { canInitializeUnity, UNITY_ADS, type UnityPrivacyDecision, type UnityState } from './unityConfig';

interface UnityNative {
  initialize(gameId: string, test: boolean, kind: string, value: boolean, allowed: boolean): Promise<UnityState>;
  updatePrivacy(kind: string, value: boolean, allowed: boolean): Promise<boolean>;
  loadInterstitial(id: string): Promise<boolean>;
  showInterstitial(): Promise<boolean>;
  status(): UnityState;
  stopAds(): Promise<boolean>;
}

let decision: UnityPrivacyDecision | null = null;
let pending: Promise<boolean> | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => decision;

/** Call only from the approved consent provider, including when a choice changes.
 * Passing null withdraws permission to request ads. The provider must also send
 * the applicable refusal/opt-out signal before clearing its decision.
 */
export function publishUnityPrivacyDecision(next: UnityPrivacyDecision | null): void {
  decision = next;
  const native = getNative();
  if (native && native.status() !== 'DISABLED') {
    if (next) void native.updatePrivacy(next.signal.kind, next.signal.value, next.adsAllowed).catch(() => false);
    else void native.stopAds().catch(() => false);
  }
  listeners.forEach((listener) => listener());
}

export function useUnityPrivacyDecision(): UnityPrivacyDecision | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

function getNative(): UnityNative | null {
  if (Platform.OS !== 'android') return null;
  try { return requireOptionalNativeModule<UnityNative>('PakigpaUnityAds'); }
  catch { return null; }
}

export async function ensureUnityReady(): Promise<boolean> {
  const current = decision;
  if (!canInitializeUnity(Platform.OS, UNITY_ADS.enabled, current) || !current) return false;
  const native = getNative();
  if (!native) return false;
  if (native.status() === 'INITIALIZED') {
    try {
      const applied = await native.updatePrivacy(current.signal.kind, current.signal.value, current.adsAllowed);
      return applied && decision === current && current.adsAllowed;
    } catch { return false; }
  }
  if (!pending) {
    pending = native.initialize(UNITY_ADS.gameId, UNITY_ADS.mode === 'test',
      current.signal.kind, current.signal.value, current.adsAllowed)
      .then((state) => state === 'INITIALIZED')
      .catch(() => false)
      .finally(() => { pending = null; });
  }
  const ready = await pending;
  return ready && decision === current && current.adsAllowed;
}

export async function preloadUnityInterstitial(): Promise<boolean> {
  if (!UNITY_ADS.interstitialEnabled || !(await ensureUnityReady()) || !decision?.adsAllowed) return false;
  try { return (await getNative()?.loadInterstitial(UNITY_ADS.interstitialPlacement)) === true; }
  catch { return false; }
}

/** Call only after an eligible, user-initiated non-critical transition. */
export async function showUnityInterstitial(): Promise<boolean> {
  if (!UNITY_ADS.interstitialEnabled || !decision?.adsAllowed) return false;
  try { return (await getNative()?.showInterstitial()) === true; }
  catch { return false; }
}
