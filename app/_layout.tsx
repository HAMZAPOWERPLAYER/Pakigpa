import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, Redirect, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { AppProvider, useApp } from '@/store/AppContext';
import { useAppFonts } from '@/hooks/useAppFonts';
import { useTheme } from '@/hooks/useTheme';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { loadAdPrivacy, watchAdPrivacyExpiry } from '@/ads/privacyStore';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash may already be hidden in fast cold-starts — safe to ignore.
});

function RootNavigator() {
  const { ready, settings } = useApp();
  const fontsLoaded = useAppFonts();
  const theme = useTheme();
  const pathname = usePathname();
  useEffect(() => { void loadAdPrivacy(); return watchAdPrivacyExpiry(); }, []);

  useEffect(() => {
    if (ready && fontsLoaded) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [ready, fontsLoaded]);

  if (!ready || !fontsLoaded) {
    // The splash overlay covers this; the themed background avoids a white
    // flash on dark-mode cold starts if the splash hides early.
    return <View style={[styles.fill, { backgroundColor: theme.colors.background }]} />;
  }

  const showOnboarding = !settings.onboardingDone;
  // Legal pages must stay reachable from onboarding (the acknowledgment
  // step links to them) — treat /legal as part of the onboarding flow.
  const onOnboardingFlow = pathname.startsWith('/onboarding') || pathname.startsWith('/legal');

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          // Gentle default; pushed detail screens opt into the platform
          // push transition and modals keep the bottom slide.
          animation: 'fade',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen
          name="semester/new"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="semester/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="course/edit"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="degrees" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="scales" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="scale-builder"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="ad-privacy" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="support" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="legal/terms" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="legal/privacy" options={{ animation: 'slide_from_right' }} />
      </Stack>
      {showOnboarding && !onOnboardingFlow ? <Redirect href="/onboarding" /> : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AppProvider>
          <RootNavigator />
        </AppProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
