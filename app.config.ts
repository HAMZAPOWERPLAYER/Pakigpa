import type { ConfigContext, ExpoConfig } from 'expo/config';

function flag(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  if (value === undefined) return fallback;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error(`${name} must be true or false`);
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'PakiGPA',
  slug: config.slug ?? 'pakigpa',
  extra: {
    ...config.extra,
    unityAds: {
      enabled: flag('UNITY_ADS_ENABLED', true),
      bannerEnabled: flag('UNITY_BANNER_ENABLED', true),
      interstitialEnabled: flag('UNITY_INTERSTITIAL_ENABLED', true),
      testMode: flag('UNITY_ADS_TEST_MODE', true),
    },
  },
});
