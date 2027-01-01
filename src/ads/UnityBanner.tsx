import React, { useEffect, useState } from 'react';
import { requireNativeView } from 'expo';
import { usePathname, useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { useAdPrivacy, useAdPrivacyLoaded } from './privacyStore';
import { AppState, Platform, StyleSheet, Text, View, type ViewProps } from 'react-native';
import { UNITY_ADS } from './unityConfig';
import { ensureUnityReady, useUnityPrivacyDecision } from './unityRuntime';

interface BannerProps extends ViewProps {
  placementId: string;
  onAdEvent?: (event: { nativeEvent: { type: string } }) => void;
}
let NativeBanner: React.ComponentType<BannerProps> | null = null;
function bannerView(): React.ComponentType<BannerProps> | null {
  if (Platform.OS !== 'android') return null;
  try { return NativeBanner ??= requireNativeView<BannerProps>('PakigpaUnityAds'); }
  catch { return null; }
}

/** A single labeled banner, mounted only on the visible academic dashboard. */
export function UnityBanner() {
  const privacy = useUnityPrivacyDecision();
  const saved = useAdPrivacy();
  const loaded = useAdPrivacyLoaded();
  const router = useRouter();
  const pathname = usePathname();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setFailed(false);
    if (active && pathname === '/' && UNITY_ADS.bannerEnabled && privacy?.adsAllowed) {
      void ensureUnityReady().then((ok) => { if (!cancelled) setReady(ok); });
    }
    return () => { cancelled = true; };
  }, [active, pathname, privacy]);
  if (Platform.OS === 'android' && loaded && !saved && active && pathname === '/') {
    return <Pressable accessibilityRole="button" onPress={() => router.push('/ad-privacy')} style={styles.container}>
      <Text style={styles.label}>Manage advertising privacy choices</Text>
    </Pressable>;
  }
  if (!ready || failed || !privacy?.adsAllowed || !active || pathname !== '/') return null;
  const Banner = bannerView();
  if (!Banner) return null;
  return (
    <View style={styles.container} accessibilityLabel="Advertisement">
      <Text style={styles.label}>Advertisement</Text>
      <Banner placementId={UNITY_ADS.bannerPlacement} style={styles.banner}
        onAdEvent={(event) => { if (event.nativeEvent.type === 'failed') setFailed(true); }} />
    </View>
  );
}
const styles = StyleSheet.create({
  container: { alignItems: 'center', marginVertical: 12 },
  label: { fontSize: 12, marginBottom: 4 },
  banner: { width: 320, maxWidth: '100%', height: 50 },
});
