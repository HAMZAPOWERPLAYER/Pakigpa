import { canInitializeUnity, UNITY_ADS, type UnityPrivacyDecision } from '@/ads/unityConfig';

const allowed: UnityPrivacyDecision = { adsAllowed: true, signal: { kind: 'opt-in', value: true } };
describe('Unity advertising gates', () => {
  it('requires Android, enablement and an approved consent decision', () => {
    expect(canInitializeUnity('android', true, allowed)).toBe(true);
    expect(canInitializeUnity('ios', true, allowed)).toBe(false);
    expect(canInitializeUnity('android', false, allowed)).toBe(false);
    expect(canInitializeUnity('android', true, null)).toBe(false);
    expect(canInitializeUnity('android', true, { ...allowed, adsAllowed: false })).toBe(false);
  });
  it('enables both formats while retaining consent gating', () => {
    expect(UNITY_ADS.enabled).toBe(true);
    expect(UNITY_ADS.bannerEnabled).toBe(true);
    expect(UNITY_ADS.interstitialEnabled).toBe(true);
  });
});
