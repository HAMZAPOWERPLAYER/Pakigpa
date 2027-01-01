import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  FileText,
  GraduationCap,
  Info,
  ListChecks,
  Scale as ScaleIcon,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react-native';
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
 * 1) Welcome + privacy overview 2) Grading scale pick (+ optional degree)
 * 3) Quick tutorial             4) Terms & Privacy acknowledgment
 */

const TOTAL_STEPS = 4;
const STEP_LABELS = ['Welcome', 'Grading scale', 'Quick guide', 'Legal'] as const;

type Step = 0 | 1 | 2 | 3;

interface StepHeadingProps {
  eyebrow?: string;
  title: string;
  body?: string;
}

function StepHeading({ eyebrow, title, body }: StepHeadingProps) {
  const theme = useTheme();
  return (
    <View style={headingStyles.wrap}>
      {eyebrow ? (
        <Text
          style={[headingStyles.eyebrow, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}
          allowFontScaling
        >
          {eyebrow}
        </Text>
      ) : null}
      <Text
        style={[headingStyles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
        allowFontScaling
      >
        {title}
      </Text>
      {body ? (
        <Text
          style={[headingStyles.body, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
          allowFontScaling
        >
          {body}
        </Text>
      ) : null}
    </View>
  );
}

const headingStyles = StyleSheet.create({
  wrap: {
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 11.5,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginBottom: 7,
  },
  title: {
    fontSize: 25,
    lineHeight: 32,
    marginBottom: 9,
  },
  body: {
    fontSize: 14.5,
    lineHeight: 22,
  },
});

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

  const gradientColors: [string, string] = [theme.colors.gradientStart, theme.colors.gradientEnd];

  const highlights = [
    {
      icon: <ListChecks size={19} color={theme.colors.accent} />,
      title: 'Semester & CGPA',
      body: 'Semester GPA and cumulative CGPA update as you add courses.',
    },
    {
      icon: <ScaleIcon size={19} color={theme.colors.accent} />,
      title: 'Pakistani scales',
      body: 'HEC and university tables, plus a custom scale builder.',
    },
    {
      icon: <TrendingUp size={19} color={theme.colors.accent} />,
      title: 'Plan & track',
      body: 'What-if grades, trend charts and transcript export.',
    },
    {
      icon: <ShieldCheck size={19} color={theme.colors.accent} />,
      title: 'Private by design',
      body: 'No account. Your records stay on this device.',
    },
  ];

  const guideSteps = [
    {
      title: 'Create a semester',
      body: 'On the Home screen, tap Add Semester and give it a name such as “Fall 2025”.',
    },
    {
      title: 'Add your courses',
      body: 'Enter each course with its credit hours and a grade — letter grades or raw marks both work.',
    },
    {
      title: 'Watch GPA update instantly',
      body: 'Semester GPA and cumulative CGPA calculate themselves. Then explore trends, what-if planning and exports.',
    },
  ];

  return (
    <Screen noAnimation>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          {/* Top bar: brand + step counter */}
          <View style={styles.topBar}>
            <View style={styles.brand}>
              <LinearGradient colors={gradientColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.brandMark}>
                <GraduationCap size={19} color="#FFFFFF" />
              </LinearGradient>
              <Text
                style={[styles.brandName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
                allowFontScaling
              >
                PakiGPA
              </Text>
            </View>
            <View style={[styles.counterPill, { backgroundColor: theme.colors.accentSoft }]}>
              <Text
                style={[styles.counterText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}
                allowFontScaling
              >
                {step + 1} / {TOTAL_STEPS}
              </Text>
            </View>
          </View>

          {/* Progress indicator */}
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: TOTAL_STEPS, now: step + 1 }}
            accessibilityLabel={`Setup progress: step ${step + 1} of ${TOTAL_STEPS}`}
          >
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[
                  styles.progressSegment,
                  { backgroundColor: i <= step ? theme.colors.accent : theme.colors.skeleton },
                ]}
              />
            ))}
          </View>
          <View style={styles.progressLabels} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {STEP_LABELS.map((label, i) => {
              const active = i === step;
              return (
                <Text
                  key={label}
                  style={[
                    styles.progressLabel,
                    {
                      color: active ? theme.colors.accent : theme.colors.textSecondary,
                      fontFamily: active ? theme.fonts.semiBold : theme.fonts.medium,
                    },
                  ]}
                  allowFontScaling
                >
                  {label}
                </Text>
              );
            })}
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {/* ------------------------------------------- Step 1: Welcome */}
            {step === 0 ? (
              <View>
                <LinearGradient
                  colors={gradientColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.heroCard}
                >
                  <View pointerEvents="none" style={[styles.heroDeco, styles.heroDecoOne]} />
                  <View pointerEvents="none" style={[styles.heroDeco, styles.heroDecoTwo]} />
                  <View style={styles.heroIconBadge}>
                    <GraduationCap size={32} color="#FFFFFF" />
                  </View>
                  <Text style={[styles.heroTitle, { fontFamily: theme.fonts.bold }]} allowFontScaling>
                    Track your semester GPA and CGPA.
                  </Text>
                  <Text style={[styles.heroBody, { fontFamily: theme.fonts.regular }]} allowFontScaling>
                    A private, on-device calculator built for Pakistani university grading scales.
                  </Text>
                </LinearGradient>

                <View style={styles.gridRow}>
                  {highlights.slice(0, 2).map((h) => (
                    <View
                      key={h.title}
                      style={[styles.tile, { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder }]}
                    >
                      <View style={[styles.tileIcon, { backgroundColor: theme.colors.accentSoft }]}>{h.icon}</View>
                      <Text
                        style={[styles.tileTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                        allowFontScaling
                      >
                        {h.title}
                      </Text>
                      <Text
                        style={[styles.tileBody, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                        allowFontScaling
                      >
                        {h.body}
                      </Text>
                    </View>
                  ))}
                </View>
                <View style={styles.gridRow}>
                  {highlights.slice(2, 4).map((h) => (
                    <View
                      key={h.title}
                      style={[styles.tile, { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder }]}
                    >
                      <View style={[styles.tileIcon, { backgroundColor: theme.colors.accentSoft }]}>{h.icon}</View>
                      <Text
                        style={[styles.tileTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                        allowFontScaling
                      >
                        {h.title}
                      </Text>
                      <Text
                        style={[styles.tileBody, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                        allowFontScaling
                      >
                        {h.body}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.trustRow}>
                  <ShieldCheck size={16} color={theme.colors.secondary} />
                  <Text
                    style={[styles.trustText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
                    allowFontScaling
                  >
                    No account required — your grades and courses stay on this phone.
                  </Text>
                </View>
                <Text
                  style={[styles.universityLine, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                  allowFontScaling
                >
                  Built for HEC, NUST, FAST, COMSATS, GIKI, UET and more.
                </Text>
              </View>
            ) : null}

            {/* ------------------------------------- Step 2: Scale + degree */}
            {step === 1 ? (
              <View>
                <StepHeading
                  eyebrow="Step 2 · Grading scale"
                  title="Choose your grading scale"
                  body="Pick the table your university uses. You can change it any time and build a fully custom scale in Settings."
                />
                <TextField
                  label="Your degree program (optional)"
                  value={degreeName}
                  onChangeText={setDegreeName}
                  placeholder="e.g. BS Computer Science"
                  accessibilityLabel="Your degree program name"
                  helper="Optional — you can add more programs later."
                  containerStyle={styles.degreeField}
                />
                <Text
                  style={[styles.pickLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}
                  allowFontScaling
                >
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
                          styles.scaleCard,
                          {
                            borderColor: selected ? theme.colors.accent : theme.colors.cardBorder,
                            backgroundColor: selected ? theme.colors.accentSoft : theme.colors.card,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.scaleBadge,
                            { backgroundColor: selected ? theme.colors.card : theme.colors.inputBg },
                          ]}
                        >
                          <ScaleIcon
                            size={17}
                            color={selected ? theme.colors.accent : theme.colors.textSecondary}
                          />
                        </View>
                        <View style={styles.scaleInfo}>
                          <Text
                            style={[
                              styles.scaleName,
                              { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold },
                            ]}
                            allowFontScaling
                          >
                            {s.name}
                          </Text>
                          {s.university ? (
                            <Text
                              style={[
                                styles.scaleUni,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                              ]}
                              allowFontScaling
                            >
                              {s.university}
                            </Text>
                          ) : null}
                        </View>
                        <View
                          style={[
                            styles.radioOuter,
                            { borderColor: selected ? theme.colors.accent : theme.colors.textTertiary },
                          ]}
                        >
                          {selected ? <View style={[styles.radioInner, { backgroundColor: theme.colors.accent }]} /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
                {selectedScale?.note ? (
                  <View style={[styles.noteCard, { backgroundColor: theme.colors.inputBg }]}>
                    <Info size={15} color={theme.colors.secondary} style={styles.noteIcon} />
                    <Text
                      style={[styles.noteText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                      allowFontScaling
                    >
                      {selectedScale.note}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* ------------------------------------------- Step 3: Guide */}
            {step === 2 ? (
              <View>
                <StepHeading
                  eyebrow="Step 3 · Quick guide"
                  title="Add your first semester"
                  body="Three quick steps — most students finish in under a minute."
                />
                {guideSteps.map((item, index) => (
                  <View
                    key={item.title}
                    style={[styles.guideCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder }]}
                  >
                    <LinearGradient
                      colors={gradientColors}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.guideNumber}
                    >
                      <Text style={[styles.guideNumberText, { fontFamily: theme.fonts.bold }]}>{index + 1}</Text>
                    </LinearGradient>
                    <View style={styles.guideText}>
                      <Text
                        style={[styles.guideTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                        allowFontScaling
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={[styles.guideBody, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                        allowFontScaling
                      >
                        {item.body}
                      </Text>
                    </View>
                  </View>
                ))}
                <View style={[styles.tipCard, { backgroundColor: theme.colors.accentSoft }]}>
                  <Sparkles size={16} color={theme.colors.accent} style={styles.noteIcon} />
                  <Text
                    style={[styles.tipText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}
                    allowFontScaling
                  >
                    Nothing is final — semesters, courses and grades can be edited or deleted later.
                  </Text>
                </View>
              </View>
            ) : null}

            {/* ------------------------------------------- Step 4: Legal */}
            {step === 3 ? (
              <View>
                <StepHeading
                  eyebrow="Step 4 · Terms & privacy"
                  title="Review and accept"
                  body="GPA results are estimates — always verify against your official university transcript."
                />

                <View style={[styles.privacyCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder }]}>
                  <View style={styles.privacyHeader}>
                    <ShieldCheck size={18} color={theme.colors.secondary} />
                    <Text
                      style={[styles.privacyTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                      allowFontScaling
                    >
                      Your privacy at a glance
                    </Text>
                  </View>
                  {[
                    'Programs, semesters, courses and settings are stored only on this device.',
                    'No account and no usage analytics in this build.',
                    'Backups and transcripts leave the device only when you choose to export or share them.',
                    'Android may show Unity Ads after you choose advertising privacy settings. You can decline or change your choices in Settings.',
                  ].map((line) => (
                    <View key={line} style={styles.privacyRow}>
                      <Check size={15} color={theme.colors.secondary} style={styles.privacyCheck} />
                      <Text
                        style={[styles.privacyText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                        allowFontScaling
                      >
                        {line}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={[styles.legalCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.cardBorder }]}>
                  <Pressable
                    onPress={() => {
                      hapticLight();
                      router.push('/legal/terms');
                    }}
                    accessibilityRole="link"
                    accessibilityLabel="Read the Terms and Conditions"
                    style={styles.legalLinkRow}
                  >
                    <View style={[styles.legalIcon, { backgroundColor: theme.colors.accentSoft }]}>
                      <FileText size={17} color={theme.colors.accent} />
                    </View>
                    <Text
                      style={[styles.legalLinkText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}
                      allowFontScaling
                    >
                      Terms & Conditions
                    </Text>
                    <ChevronRight size={17} color={theme.colors.textTertiary} />
                  </Pressable>
                  <View style={[styles.legalDivider, { backgroundColor: theme.colors.cardBorder }]} />
                  <Pressable
                    onPress={() => {
                      hapticLight();
                      router.push('/legal/privacy');
                    }}
                    accessibilityRole="link"
                    accessibilityLabel="Read the Privacy Policy"
                    style={styles.legalLinkRow}
                  >
                    <View style={[styles.legalIcon, { backgroundColor: theme.colors.accentSoft }]}>
                      <ShieldCheck size={17} color={theme.colors.accent} />
                    </View>
                    <Text
                      style={[styles.legalLinkText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}
                      allowFontScaling
                    >
                      Privacy Policy
                    </Text>
                    <ChevronRight size={17} color={theme.colors.textTertiary} />
                  </Pressable>
                </View>

                <View
                  style={[
                    styles.ackCard,
                    {
                      backgroundColor: theme.colors.card,
                      borderColor: acknowledged ? theme.colors.accent : theme.colors.cardBorder,
                    },
                  ]}
                >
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
                  <Text
                    style={[styles.ackText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}
                    allowFontScaling
                  >
                    I have read and accept the Terms & Conditions and Privacy Policy
                  </Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer actions */}
          <View style={styles.footer}>
            {step === 3 && !acknowledged ? (
              <View style={styles.gateHint} accessibilityLiveRegion="polite">
                <Info size={14} color={theme.colors.textSecondary} />
                <Text
                  style={[styles.gateHintText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
                  allowFontScaling
                >
                  Accept the Terms & Privacy Policy to continue.
                </Text>
              </View>
            ) : null}

            {step === 0 ? (
              <Button label="Continue" size="lg" onPress={next} />
            ) : (
              <View style={styles.buttonRow}>
                <Button
                  label="Back"
                  variant="secondary"
                  size="lg"
                  onPress={back}
                  strongHaptic={false}
                  icon={<ArrowLeft size={17} color={theme.colors.accent} />}
                />
                <Button
                  label={step === TOTAL_STEPS - 1 ? 'Get Started' : 'Continue'}
                  size="lg"
                  onPress={() => {
                    if (step === TOTAL_STEPS - 1) {
                      void finish(true);
                    } else {
                      next();
                    }
                  }}
                  disabled={step === TOTAL_STEPS - 1 ? !acknowledged || finishing : false}
                  loading={step === TOTAL_STEPS - 1 ? finishing : false}
                  icon={
                    step === TOTAL_STEPS - 1 ? undefined : (
                      <ArrowRight size={17} color={theme.colors.accentOn} />
                    )
                  }
                  style={styles.primaryFlex}
                />
              </View>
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
                <Text
                  style={[styles.skipText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
                  allowFontScaling
                >
                  I&apos;ll set this up later
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 17,
    letterSpacing: 0.2,
  },
  counterPill: {
    minHeight: 26,
    paddingHorizontal: 11,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    fontSize: 12,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 16,
  },
  progressSegment: {
    flex: 1,
    height: 5,
    borderRadius: 999,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 7,
  },
  progressLabel: {
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 18,
    paddingBottom: 20,
  },
  heroCard: {
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingVertical: 24,
    overflow: 'hidden',
  },
  heroDeco: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  heroDecoOne: {
    width: 170,
    height: 170,
    right: -52,
    top: -58,
  },
  heroDecoTwo: {
    width: 110,
    height: 110,
    left: -34,
    bottom: -44,
  },
  heroIconBadge: {
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    lineHeight: 32,
    marginBottom: 8,
  },
  heroBody: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 14,
    lineHeight: 21,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  tile: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    minHeight: 132,
  },
  tileIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  tileTitle: {
    fontSize: 13.5,
    lineHeight: 18,
    marginBottom: 4,
  },
  tileBody: {
    fontSize: 12,
    lineHeight: 17.5,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 18,
    paddingHorizontal: 2,
  },
  trustText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  universityLine: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
    paddingHorizontal: 2,
  },
  degreeField: {
    marginBottom: 4,
  },
  pickLabel: {
    fontSize: 13,
    marginTop: 16,
    marginBottom: 9,
  },
  scaleList: {
    gap: 9,
  },
  scaleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: MIN_TOUCH_TARGET + 10,
  },
  scaleBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleInfo: {
    flex: 1,
  },
  scaleName: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  scaleUni: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginTop: 12,
  },
  noteIcon: {
    marginTop: 2,
  },
  noteText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
  },
  guideCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
    borderWidth: 1,
    borderRadius: 16,
    padding: 15,
    marginBottom: 11,
  },
  guideNumber: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideNumberText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  guideText: {
    flex: 1,
  },
  guideTitle: {
    fontSize: 15,
    lineHeight: 21,
    marginBottom: 4,
  },
  guideBody: {
    fontSize: 13,
    lineHeight: 19.5,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 4,
  },
  tipText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
  },
  privacyCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
  },
  privacyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 10,
  },
  privacyTitle: {
    fontSize: 15,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginTop: 8,
  },
  privacyCheck: {
    marginTop: 3,
  },
  privacyText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19.5,
  },
  legalCard: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  legalLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    paddingVertical: 8,
  },
  legalIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legalLinkText: {
    flex: 1,
    fontSize: 14.5,
  },
  legalDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 48,
  },
  ackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  ackText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
  },
  footer: {
    paddingBottom: 10,
    gap: 9,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  primaryFlex: {
    flex: 1,
  },
  gateHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  gateHintText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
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
