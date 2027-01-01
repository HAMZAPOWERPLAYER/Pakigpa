/**
 * UUID v4 generator. Uses the platform crypto-backed randomUUID when
 * available and falls back to a UUID-shaped random string. Sync by design —
 * ids are minted inline during data mutations and asset seeding.
 */
export function newId(): string {
  try {
    const uuid = cryptoRandomUuid();
    if (uuid) return uuid;
  } catch {
    // fall through to the Math.random fallback
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function cryptoRandomUuid(): string | null {
  const cryptoRef = globalThis.crypto;
  if (cryptoRef && typeof cryptoRef.randomUUID === 'function') {
    return cryptoRef.randomUUID();
  }
  return null;
}
