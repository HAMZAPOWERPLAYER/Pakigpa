import { parsePrivacyChoice, toUnityDecision, PRIVACY_VERSION, PRIVACY_MAX_AGE_MS, type PrivacyChoice } from '@/ads/privacyChoices';
const base: PrivacyChoice = { version: PRIVACY_VERSION, savedAt: 1000, age: 'adult', region: 'eea-uk', choice: 'contextual' };
describe('developer consent choices', () => {
  it('maps regional choices to Unity signals', () => {
    expect(toUnityDecision(base)).toEqual({ adsAllowed: true, signal: { kind: 'opt-in', value: false } });
    expect(toUnityDecision({ ...base, choice: 'personalized' }).signal).toEqual({ kind: 'opt-in', value: true });
    expect(toUnityDecision({ ...base, region: 'us' }).signal).toEqual({ kind: 'opt-out', value: true });
    expect(toUnityDecision({ ...base, region: 'other' }).signal).toEqual({ kind: 'non-behavioral', value: true });
  });
  it('never allows ads for minors, unknown regions or refusal', () => {
    for (const record of [{ ...base, age: 'under-18' as const }, { ...base, region: null },
      { ...base, choice: 'none' as const }, { ...base, region: 'other' as const, choice: 'personalized' as const }]) {
      expect(toUnityDecision(record).adsAllowed).toBe(false);
    }
  });
  it('rejects stale or malformed choices', () => {
    expect(parsePrivacyChoice(base, 1001)).toEqual(base);
    expect(parsePrivacyChoice(base, 1000 + PRIVACY_MAX_AGE_MS + 1)).toBeNull();
    expect(parsePrivacyChoice({ ...base, age: 'invalid' }, 1001)).toBeNull();
    expect(parsePrivacyChoice(null)).toBeNull();
  });
});
