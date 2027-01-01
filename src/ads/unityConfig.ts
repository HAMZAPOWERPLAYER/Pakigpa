import { Platform } from 'react-native';

export type UnityMode = 'test' | 'live';
export type UnityPrivacySignal = {
  kind: 'opt-in' | 'opt-out' | 'non-behavioral';
  value: boolean;
};
/** Supplied by the owner-approved, region-aware consent solution. */
export type UnityPrivacyDecision = {
  adsAllowed: boolean;
  signal: UnityPrivacySignal;
};

export const UNITY_ADS = {
  gameId: '800572484',
  bannerPlacement: 'BP_Banner_Android',
  interstitialPlacement: 'BP_Interstitial_Android',
  mode: (process.env.EXPO_PUBLIC_UNITY_ADS_MODE === 'live' ? 'live' : 'test') as UnityMode,
  enabled: true,
  bannerEnabled: true,
  interstitialEnabled: true,
} as const;

export type UnityState = 'DISABLED' | 'WAITING_FOR_CONSENT' | 'INITIALIZING' | 'INITIALIZED' | 'FAILED' | 'DISPOSED';

export function canInitializeUnity(platform: string, enabled: boolean, decision: UnityPrivacyDecision | null): boolean {
  return platform === 'android' && enabled && decision?.adsAllowed === true;
}

export function isUnityAvailable(decision: UnityPrivacyDecision | null): boolean {
  return canInitializeUnity(Platform.OS, UNITY_ADS.enabled, decision);
}
