import { useEffect, useRef, useState } from 'react';

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;

/**
 * Animates a number up to `target` on mount and whenever the target changes
 * (animating from the previously displayed value). Returns null when the
 * target is null so callers keep their "—" rendering. Used for the hero
 * CGPA count-up.
 */
export function useCountUp(target: number | null, durationMs = 900): number | null {
  const [display, setDisplay] = useState<number | null>(target === null ? null : 0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (target === null) {
      setDisplay(null);
      return;
    }
    const startValue = fromRef.current;
    const startedAt = Date.now();
    let raf = 0;

    const tick = (): void => {
      const elapsed = Date.now() - startedAt;
      const t = Math.min(1, elapsed / durationMs);
      const value = startValue + (target - startValue) * easeOutCubic(t);
      fromRef.current = value;
      setDisplay(value);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return display;
}
