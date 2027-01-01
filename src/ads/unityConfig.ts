import { Platform } from 'react-native';
import Constants from 'expo-constants';

export type UnityMode = 'test' | 'live';
export type UnityPrivacySignal = {
  kind: 'opt-in' | 'opt-out' | 'non-behavioral';
  value: boolean;
};
/** Result of the local developer-consent flow. */
export type UnityPrivacyDecision = {
  adsAllowed: boolean;
  signal: UnityPrivacySignal;
};

type UnityBuildFlags = { enabled?: boolean; bannerEnabled?: boolean; interstitialEnabled?: boolean; testMode?: boolean };
const flags = Constants.expoConfig?.extra?.unityAds as UnityBuildFlags | undefined;
export const UNITY_ADS = {
  gameId: '800572484',
  bannerPlacement: 'BP_Banner_Android',
  interstitialPlacement: 'BP_Interstitial_Android',
  enabled: flags?.enabled === true,
  bannerEnabled: flags?.bannerEnabled === true,
  interstitialEnabled: flags?.interstitialEnabled === true,
  testMode: flags?.testMode !== false,
} as const;

export type UnityState = 'DISABLED' | 'WAITING_FOR_CONSENT' | 'INITIALIZING' | 'INITIALIZED' | 'FAILED' | 'DISPOSED';

export function canInitializeUnity(platform: string, enabled: boolean, decision: UnityPrivacyDecision | null): boolean {
  return platform === 'android' && enabled && decision?.adsAllowed === true;
}

export function isUnityAvailable(decision: UnityPrivacyDecision | null): boolean {
  return canInitializeUnity(Platform.OS, UNITY_ADS.enabled, decision);
}
