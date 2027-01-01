import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CalendarPlus, Info, Sparkles } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { TextField } from '@/ui/components/TextField';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';

/** Modal: create a semester in the active degree. */
export default function NewSemesterModal() {
  const theme = useTheme();
  const router = useRouter();
  const app = useApp();

  const [name, setName] = useState('');
  const [term, setTerm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string }>({});
  const [saving, setSaving] = useState(false);

  const suggestion = useMemo(() => {
    const n = app.semesters.filter((s) => s.degreeId === app.activeDegree?.id).length;
    return `Semester ${n + 1}`;
  }, [app.semesters, app.activeDegree]);

  const onCreate = async () => {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      setFieldErrors({ name: 'Semester name is required' });
      return;
    }
    if (!app.activeDegree) {
      setFieldErrors({ name: 'Create a degree program first' });
      return;
    }
    setSaving(true);
    try {
      const result = await app.addSemester(app.activeDegree.id, {
        name: trimmed,
        term: term.trim().length > 0 ? term.trim() : null,
      });
      if (!result.success) {
        setFieldErrors({ name: result.error.message });
        return;
      }
      hapticSuccess();
      router.replace(`/semester/${result.data.id}`);
    } finally {
      setSaving(false);
    }
  };

  const useSuggestion = () => {
    hapticLight();
    setName(suggestion);
    if (fieldErrors.name) setFieldErrors({});
  };

  return (
    <Screen noAnimation>
      <Header title="New Semester" subtitle={app.activeDegree?.name ?? 'No program selected'} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.intro}>
            <View style={[styles.introIcon, { backgroundColor: theme.colors.accentSoft }]}>
              <CalendarPlus size={24} color={theme.colors.accent} />
            </View>
            <Text
              style={[styles.introTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}
            >
              Add a semester
            </Text>
            <Text
              style={[styles.introText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            >
              Name it after the term, for example “Fall 2025” or “Semester 3”. You can add courses,
              grades and credits inside it next.
            </Text>
          </View>

          <Card style={styles.formCard}>
            <TextField
              label="Semester name"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (fieldErrors.name) setFieldErrors({});
              }}
              placeholder={suggestion}
              maxLength={60}
              accessibilityLabel="Semester name"
              error={fieldErrors.name}
              autoFocus
              returnKeyType="next"
            />
            {name.trim().length === 0 ? (
              <Pressable
                onPress={useSuggestion}
                accessibilityRole="button"
                accessibilityLabel={`Use suggested name ${suggestion}`}
                style={({ pressed }) => [
                  styles.suggestionChip,
                  {
                    backgroundColor: theme.colors.accentSoft,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Sparkles size={13} color={theme.colors.accent} />
                <Text
                  style={[styles.suggestionText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}
                  numberOfLines={1}
                >
                  Use “{suggestion}”
                </Text>
              </Pressable>
            ) : null}

            <TextField
              label="Term (optional)"
              value={term}
              onChangeText={setTerm}
              placeholder="e.g. Fall 2025"
              maxLength={40}
              accessibilityLabel="Term, optional"
              containerStyle={styles.termField}
              returnKeyType="done"
            />

            <View style={[styles.noteRow, { backgroundColor: theme.colors.surfaceMuted }]}>
              <Info size={15} color={theme.colors.textSecondary} />
              <Text
                style={[styles.noteText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
              >
                You can reorder, rename and duplicate semesters any time from the semester screen.
              </Text>
            </View>
          </Card>

          <View style={styles.actions}>
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => router.back()}
              style={styles.actionBtn}
              strongHaptic={false}
              disabled={saving}
            />
            <Button
              label="Create Semester"
              onPress={() => void onCreate()}
              loading={saving}
              style={styles.actionBtn}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 28,
    flexGrow: 1,
  },
  intro: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 18,
  },
  introIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  introTitle: {
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
  },
  introText: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
  },
  formCard: {
    padding: 16,
  },
  suggestionChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 34,
    marginTop: 10,
  },
  suggestionText: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  termField: {
    marginTop: 16,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 16,
  },
  noteText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  actionBtn: {
    flex: 1,
  },
});
