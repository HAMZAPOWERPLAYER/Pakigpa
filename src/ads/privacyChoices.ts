import type { UnityPrivacyDecision } from './unityConfig';

export const PRIVACY_VERSION = 1;
export const PRIVACY_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
export type Region = 'eea-uk' | 'us' | 'brazil' | 'other';
export type AgeBand = 'adult' | 'under-18' | 'unspecified';
export type AdChoice = 'personalized' | 'contextual' | 'none';
export interface PrivacyChoice {
  version: number;
  savedAt: number;
  region: Region | null;
  age: AgeBand;
  choice: AdChoice;
}

/** Product policy requires an adult, known region and explicit choice for ads.
 * Regional signals follow Unity's non-TCF Developer Consent API.
 */
export function toUnityDecision(record: PrivacyChoice): UnityPrivacyDecision {
  const allowed = record.age === 'adult' && record.region !== null && record.choice !== 'none'
    && (record.region !== 'other' || record.choice === 'contextual');
  if (!allowed) return { adsAllowed: false, signal: { kind: 'non-behavioral', value: true } };
  if (record.region === 'us') {
    return { adsAllowed: true, signal: { kind: 'opt-out', value: record.choice !== 'personalized' } };
  }
  if (record.region === 'eea-uk' || record.region === 'brazil') {
    return { adsAllowed: true, signal: { kind: 'opt-in', value: record.choice === 'personalized' } };
  }
  return { adsAllowed: true, signal: { kind: 'non-behavioral', value: true } };
}

export function parsePrivacyChoice(value: unknown, now = Date.now()): PrivacyChoice | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as Partial<PrivacyChoice>;
  if (r.version !== PRIVACY_VERSION || typeof r.savedAt !== 'number' || !Number.isFinite(r.savedAt)
    || r.savedAt > now || now - r.savedAt > PRIVACY_MAX_AGE_MS
    || ![null, 'eea-uk', 'us', 'brazil', 'other'].includes(r.region ?? null)
    || !['adult', 'under-18', 'unspecified'].includes(r.age ?? '')
    || !['personalized', 'contextual', 'none'].includes(r.choice ?? '')) return null;
  return { version: r.version, savedAt: r.savedAt, region: r.region ?? null, age: r.age as AgeBand, choice: r.choice as AdChoice };
}
