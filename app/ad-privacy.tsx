import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Button } from '@/ui/components/Button';
import { Card, SectionTitle } from '@/ui/components/Card';
import { useTheme } from '@/hooks/useTheme';
import { saveAdPrivacy, useAdPrivacy, useAdPrivacyLoaded } from '@/ads/privacyStore';
import { PRIVACY_VERSION, type AdChoice, type AgeBand, type Region } from '@/ads/privacyChoices';

export default function AdPrivacyScreen() {
  const theme = useTheme();
  const saved = useAdPrivacy();
  const loaded = useAdPrivacyLoaded();
  const [age, setAge] = useState<AgeBand | null>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const [choice, setChoice] = useState<AdChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [initialized, setInitialized] = useState(false);
  useEffect(() => {
    if (!loaded || initialized) return;
    if (saved) { setAge(saved.age); setRegion(saved.region); setChoice(saved.choice); }
    setInitialized(true);
  }, [loaded, initialized, saved]);

  const save = async (refuse = false) => {
    if (busy) return;
    const finalAge = refuse ? (age ?? 'unspecified') : age;
    const finalChoice = refuse || finalAge !== 'adult' ? 'none' : choice;
    if (!finalAge || !finalChoice || (finalChoice !== 'none' && !region)) return;
    if (region === 'other' && finalChoice === 'personalized') {
      Alert.alert('Choose contextual ads', 'Personalized ads are unavailable for this region selection.');
      return;
    }
    setBusy(true);
    try {
      await saveAdPrivacy({ version: PRIVACY_VERSION, savedAt: Date.now(), age: finalAge, region, choice: finalChoice });
      setAge(finalAge); setChoice(finalChoice);
      Alert.alert('Privacy choices saved', finalChoice === 'none' ? 'Advertising is off for this device.' : 'You can change these choices anytime in Settings.');
    } catch {
      Alert.alert('Could not save choices', 'Ads remain off for this session. Please try again.');
    } finally { setBusy(false); }
  };
  const option = (label: string, selected: boolean, onPress: () => void) => (
    <Button key={label} label={label} variant={selected ? 'secondary' : 'outline'} onPress={onPress}
      accessibilityLabel={`${label}${selected ? ', selected' : ''}`} fullWidth strongHaptic={false} />
  );
  return (
    <Screen>
      <Header title="Advertising privacy" subtitle="Manage your choices anytime" />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.regular, lineHeight: 22 }}>
            Unity Ads may process device identifiers, IP address, approximate location and ad interactions.
            Your academic records are not sent to Unity. You can use PakiGPA without ads.
          </Text>
          <Button label="Unity privacy policy" variant="ghost" strongHaptic={false}
            onPress={() => { void Linking.openURL('https://unity.com/legal/privacy-policy').catch(() => undefined); }} />
        </Card>
        <SectionTitle title="Age group" />
        <View style={styles.options}>
          {option('18 or older', age === 'adult', () => setAge('adult'))}
          {option('Under 18', age === 'under-18', () => { setAge('under-18'); setChoice('none'); })}
          {option('Prefer not to say', age === 'unspecified', () => { setAge('unspecified'); setChoice('none'); })}
        </View>
        {age === 'adult' ? <>
          <SectionTitle title="Region" />
          <View style={styles.options}>
            {option('EEA or United Kingdom', region === 'eea-uk', () => setRegion('eea-uk'))}
            {option('United States', region === 'us', () => setRegion('us'))}
            {option('Brazil', region === 'brazil', () => setRegion('brazil'))}
            {option('Other region', region === 'other', () => { setRegion('other'); if (choice === 'personalized') setChoice(null); })}
          </View>
          <SectionTitle title="Advertising choice" />
          <Text style={{ color: theme.colors.textSecondary }}>Choose how Unity may use data for ads. Contextual ads do not use your interests for personalization.</Text>
          <View style={styles.options}>
            {region !== 'other' ? option('Personalized ads', choice === 'personalized', () => setChoice('personalized')) : null}
            {option('Contextual ads only', choice === 'contextual', () => setChoice('contextual'))}
            {option('No ads', choice === 'none', () => setChoice('none'))}
          </View>
        </> : null}
        <Button label="Save privacy choices" fullWidth loading={busy}
          disabled={!loaded || !age || (age === 'adult' && (!choice || (choice !== 'none' && !region)))} onPress={() => void save()} />
        <Button label="Decline advertising" variant="outline" fullWidth disabled={busy} onPress={() => void save(true)} />
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  options: { gap: 8 },
});
