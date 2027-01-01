import { useFonts } from 'expo-font';

/**
 * Loads Inter (regular/medium/semibold/bold). Resolves when fonts are ready
 * so the root layout can gate the first render on `loaded`.
 */
export function useAppFonts(): boolean {
  const [loaded] = useFonts({
    Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
    Inter_500Medium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
    Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
    Inter_700Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
  });
  return loaded;
}
