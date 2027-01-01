import { Platform } from 'react-native';

export const UNITY_ADS = {
  gameId: '800572484',
  bannerPlacement: 'BP_Banner_Android',
  interstitialPlacement: 'BP_Interstitial_Android',
  enabled: false,
  testMode: true,
  bannerEnabled: true,
  interstitialEnabled: false,
} as const;

export type UnityState = 'DISABLED' | 'WAITING_FOR_CONSENT' | 'INITIALIZING' | 'INITIALIZED' | 'FAILED' | 'DISPOSED';

// An approved consent provider must supply a current decision before initialization.
export function canInitializeUnity(platform: string, enabled: boolean, approvedConsent: boolean | null): boolean {
  return platform === 'android' && enabled && approvedConsent === true;
}

export function isUnityAvailable(): boolean {
  return canInitializeUnity(Platform.OS, UNITY_ADS.enabled, null);
}
