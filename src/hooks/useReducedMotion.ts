import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Tracks the system "reduce motion" accessibility setting and updates live
 * when the user changes it.
 *
 * React Native 0.88 exposes the async query + change event but no bundled
 * hook, so this wraps them. When the native API is unavailable (unit tests,
 * unsupported platforms) it safely falls back to `false` — callers can use
 * the hook unconditionally.
 */
export function useReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;

    const handleChange = (next: boolean | null | undefined): void => {
      if (mounted && typeof next === 'boolean') {
        setReducedMotion(next);
      }
    };

    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => handleChange(value))
      .catch(() => {
        // Keep the safe default (motion allowed) if the query fails.
      });

    let subscription: { remove(): void } | null = null;
    try {
      subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', handleChange);
    } catch {
      subscription = null;
    }

    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  return reducedMotion;
}
