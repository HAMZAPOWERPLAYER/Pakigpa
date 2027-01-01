import { canInitializeUnity, UNITY_ADS } from '@/ads/unityConfig';

describe('Unity advertising gates', () => {
  it('requires Android, enablement and an approved consent decision', () => {
    expect(canInitializeUnity('android', true, true)).toBe(true);
    expect(canInitializeUnity('ios', true, true)).toBe(false);
    expect(canInitializeUnity('android', false, true)).toBe(false);
    expect(canInitializeUnity('android', true, null)).toBe(false);
    expect(canInitializeUnity('android', true, false)).toBe(false);
  });
  it('keeps live advertising and interstitials disabled by default', () => {
    expect(UNITY_ADS.enabled).toBe(false);
    expect(UNITY_ADS.testMode).toBe(true);
    expect(UNITY_ADS.interstitialEnabled).toBe(false);
  });
});
