import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { GraduationCap, Check, ListChecks, ChevronRight } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Button } from '@/ui/components/Button';
import { TextField } from '@/ui/components/TextField';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { BUILTIN_SCALES } from '@/lib/builtinScales';
import { hapticLight, hapticSelection } from '@/lib/haptics';
import { MIN_TOUCH_TARGET } from '@/lib/theme';

/**
 * 4-step skippable onboarding:
 * 1) Welcome + privacy overview 2) Grading scale pick
 * 3) Quick tutorial             4) Terms & Privacy acknowledgment
 */

const TOTAL_STEPS = 4;

type Step = 0 | 1 | 2 | 3;

export default function OnboardingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const app = useApp();

  const [step, setStep] = useState<Step>(0);
  const [degreeName, setDegreeName] = useState('');
  const [scaleId, setScaleId] = useState<string>(BUILTIN_SCALES[0]?.id ?? 'builtin-hec');
  const [acknowledged, setAcknowledged] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const selectedScale = useMemo(
    () => BUILTIN_SCALES.find((s) => s.id === scaleId) ?? BUILTIN_SCALES[0],
    [scaleId],
  );

  const finish = async (withSetup: boolean) => {
    setFinishing(true);
    try {
      // Only the full flow (Get Started) carries a legal acknowledgment;
      // skipping setup must never record acceptance.
      const result = await app.completeOnboarding(
        withSetup ? degreeName : null,
        scaleId,
        withSetup && acknowledged,
      );
      if (!result.success) {
        Alert.alert('Could not finish setup', result.error.message);
        return;
      }
      router.replace('/(tabs)');
    } finally {
      setFinishing(false);
    }
  };

  const next = () => {
    hapticLight();
    setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1) as Step);
  };

  const back = () => {
    hapticLight();
    setStep((s) => Math.max(0, s - 1) as Step);
  };

  return (
    <Screen noAnimation>
      <View style={styles.container}>
        <View style={styles.dotsRow} accessibilityRole="text" accessibilityLabel={`Step ${step + 1} of ${TOTAL_STEPS}`}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[styles.dot, { backgroundColor: i <= step ? theme.colors.accent : theme.colors.skeleton }]}
            />
          ))}
        </View>

        {step === 0 ? (
          <View style={styles.stepBody}>
            <LinearGradient
              colors={theme.isDark ? ['#3A3670', '#2A2758'] : ['#4F46E5', '#6D28D9']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroIcon}
            >
              <GraduationCap size={44} color="#FFFFFF" />
            </LinearGradient>
            <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
              Track your semester GPA and CGPA.
            </Text>
            <Text style={[styles.body, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              No account required. Your grades and courses are stored on your phone.
            </Text>
            <View style={styles.promiseRow}>
              <Check size={18} color={theme.colors.secondary} />
              <Text style={[styles.promiseText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                Built for HEC, NUST, FAST, COMSATS, GIKI, UET and more.
              </Text>
            </View>
            <View style={styles.promiseRow}>
              <ListChecks size={18} color={theme.colors.secondary} />
              <Text style={[styles.promiseText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                Semester GPA, cumulative CGPA, what-if planning and transcripts.
              </Text>
            </View>
          </View>
        ) : null}

        {step === 1 ? (
          <View style={styles.stepBody}>
            <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
              Which grading scale should we start with?
            </Text>
            <Text style={[styles.body, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              Choose the table your university uses. You can change this any time — and build a fully
              custom scale in Settings.
            </Text>
            <TextField
              label="Your degree program (optional)"
              value={degreeName}
              onChangeText={setDegreeName}
              placeholder="e.g. BS Computer Science"
              accessibilityLabel="Your degree program name"
              containerStyle={styles.degreeField}
            />
            <Text style={[styles.pickLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
              Grading scale
            </Text>
            <View style={styles.scaleList}>
              {BUILTIN_SCALES.map((s) => {
                const selected = s.id === scaleId;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => {
                      hapticSelection();
                      setScaleId(s.id);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${s.name}${s.university ? `, ${s.university}` : ''}`}
                    style={[
                      styles.scaleRow,
                      {
                        borderColor: selected ? theme.colors.accent : theme.colors.cardBorder,
                        backgroundColor: selected ? theme.colors.accentSoft : theme.colors.card,
                      },
                    ]}
                  >
                    <View style={styles.scaleInfo}>
                      <Text style={[styles.scaleName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                        {s.name}
                      </Text>
                      {s.university ? (
                        <Text style={[styles.scaleUni, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]} numberOfLines={1}>
                          {s.university}
                        </Text>
                      ) : null}
                    </View>
                    {selected ? <Check size={18} color={theme.colors.accent} /> : null}
                  </Pressable>
                );
              })}
            </View>
            {selectedScale?.note ? (
              <Text style={[styles.scaleNote, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                {selectedScale.note}
              </Text>
            ) : null}
          </View>
        ) : null}

        {step === 2 ? (
          <View style={styles.stepBody}>
            <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
              Add your first semester
            </Text>
            <View style={styles.tutorialRow}>
              <Text style={[styles.tutorialNum, { color: theme.colors.accent, fontFamily: theme.fonts.bold }]}>1</Text>
              <Text style={[styles.body, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, flex: 1 }]}>
                Tap <Text style={{ fontFamily: theme.fonts.semiBold, color: theme.colors.textPrimary }}>Add Semester</Text> on
                the home screen and give it a name like “Fall 2025”.
              </Text>
            </View>
            <View style={styles.tutorialRow}>
              <Text style={[styles.tutorialNum, { color: theme.colors.accent, fontFamily: theme.fonts.bold }]}>2</Text>
              <Text style={[styles.body, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, flex: 1 }]}>
                Add each course with its <Text style={{ fontFamily: theme.fonts.semiBold, color: theme.colors.textPrimary }}>credit hours</Text> and
                grade — letter or raw marks, both work.
              </Text>
            </View>
            <View style={styles.tutorialRow}>
              <Text style={[styles.tutorialNum, { color: theme.colors.accent, fontFamily: theme.fonts.bold }]}>3</Text>
              <Text style={[styles.body, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, flex: 1 }]}>
                Your semester GPA and cumulative CGPA update <Text style={{ fontFamily: theme.fonts.semiBold, color: theme.colors.textPrimary }}>instantly</Text> —
                then watch the trend, plan what-ifs, and export transcripts.
              </Text>
            </View>
          </View>
        ) : null}

        {step === 3 ? (
          <View style={styles.stepBody}>
            <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
              Terms & Privacy
            </Text>
            <Text style={[styles.body, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              PakiGPA stores your grades and courses on your device. GPA results are estimates — always
              verify against your official university transcript.
            </Text>
            <View style={styles.legalLinks}>
              <Pressable
                onPress={() => {
                  hapticLight();
                  router.push('/legal/terms');
                }}
                accessibilityRole="link"
                accessibilityLabel="Read the Terms and Conditions"
                style={styles.legalLinkRow}
              >
                <Text style={[styles.legalLink, { color: theme.colors.accent, fontFamily: theme.fonts.medium }]}>
                  Read Terms & Conditions
                </Text>
                <ChevronRight size={15} color={theme.colors.accent} />
              </Pressable>
              <Pressable
                onPress={() => {
                  hapticLight();
                  router.push('/legal/privacy');
                }}
                accessibilityRole="link"
                accessibilityLabel="Read the Privacy Policy"
                style={styles.legalLinkRow}
              >
                <Text style={[styles.legalLink, { color: theme.colors.accent, fontFamily: theme.fonts.medium }]}>
                  Read Privacy Policy
                </Text>
                <ChevronRight size={15} color={theme.colors.accent} />
              </Pressable>
            </View>
            <View style={styles.ackRow}>
              <Switch
                value={acknowledged}
                onValueChange={(v) => {
                  hapticSelection();
                  setAcknowledged(v);
                }}
                trackColor={{ false: theme.colors.skeleton, true: theme.colors.accent }}
                thumbColor="#FFFFFF"
                accessibilityLabel="I have read and accept the Terms and Privacy Policy"
              />
              <Text style={[styles.ackText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, flex: 1 }]}>
                I have read and accept the Terms & Conditions and Privacy Policy
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.footer}>
          {step > 0 ? (
            <Button label="Back" variant="ghost" onPress={back} style={styles.footerBtn} strongHaptic={false} />
          ) : (
            <View style={styles.footerBtn} />
          )}
          {step < TOTAL_STEPS - 1 ? (
            <Button label="Continue" onPress={next} style={styles.footerBtn} />
          ) : (
            <Button
              label="Get Started"
              onPress={() => {
                void finish(true);
              }}
              disabled={!acknowledged || finishing}
              loading={finishing}
              style={styles.footerBtn}
            />
          )}
          {step === 0 ? (
            <Pressable
              disabled={finishing}
              onPress={() => {
                void finish(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Skip setup and start with defaults"
              style={styles.skip}
            >
              <Text style={[styles.skipText, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>
                I'll set this up later
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingTop: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stepBody: {
    flex: 1,
    paddingTop: 28,
  },
  heroIcon: {
    width: 88,
    height: 88,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    marginBottom: 10,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  promiseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  promiseText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  degreeField: {
    marginTop: 18,
  },
  pickLabel: {
    fontSize: 13,
    marginTop: 18,
    marginBottom: 8,
  },
  scaleList: {
    gap: 8,
  },
  scaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: 8,
  },
  scaleInfo: {
    flex: 1,
  },
  scaleName: {
    fontSize: 14,
  },
  scaleUni: {
    fontSize: 11,
    marginTop: 1,
  },
  scaleNote: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 10,
  },
  tutorialRow: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 22,
    alignItems: 'flex-start',
  },
  tutorialNum: {
    fontSize: 22,
  },
  legalLinks: {
    marginTop: 18,
    gap: 10,
  },
  legalLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: MIN_TOUCH_TARGET,
  },
  legalLink: {
    fontSize: 14,
  },
  ackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
  },
  ackText: {
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    paddingBottom: 12,
    gap: 8,
  },
  footerBtn: {
    alignSelf: 'stretch',
  },
  skip: {
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 13,
  },
});
