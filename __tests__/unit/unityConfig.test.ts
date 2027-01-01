import { canInitializeUnity, type UnityPrivacyDecision } from '@/ads/unityConfig';
import { readFileSync } from 'node:fs';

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
    const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
    expect(eas.build.production.env).toEqual({
      UNITY_ADS_ENABLED: 'true', UNITY_BANNER_ENABLED: 'true',
      UNITY_INTERSTITIAL_ENABLED: 'true', UNITY_ADS_TEST_MODE: 'false',
    });
    expect(eas.build.preview.env.UNITY_ADS_TEST_MODE).toBe('true');
  });
});
