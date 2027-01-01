import * as Haptics from 'expo-haptics';

/**
 * Centralized haptics with a global enable switch driven by Settings.
 * All calls are fire-and-forget — a haptic failure must never break a flow.
 */

let enabled = true;

export function setHapticsEnabled(value: boolean): void {
  enabled = value;
}

function fire(effect: () => Promise<void>): void {
  if (!enabled) return;
  effect().catch(() => {
    // Haptics are best-effort; ignore unsupported-device errors.
  });
}

export function hapticLight(): void {
  fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

export function hapticMedium(): void {
  fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

export function hapticSuccess(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

export function hapticWarning(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

export function hapticError(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}

export function hapticSelection(): void {
  fire(() => Haptics.selectionAsync());
}
