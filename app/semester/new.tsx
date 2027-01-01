import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Button } from '@/ui/components/Button';
import { TextField } from '@/ui/components/TextField';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { hapticSuccess } from '@/lib/haptics';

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

  return (
    <Screen noAnimation>
      <Header title="New Semester" subtitle={app.activeDegree?.name ?? 'No program selected'} />
      <View style={styles.body}>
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
        />
        <TextField
          label="Term (optional)"
          value={term}
          onChangeText={setTerm}
          placeholder="e.g. Fall 2025"
          maxLength={40}
          accessibilityLabel="Term, optional"
          containerStyle={styles.gap}
        />
        <Text style={[styles.hint, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
          You can reorder, rename and duplicate semesters any time from the semester screen.
        </Text>
        <View style={styles.actions}>
          <Button label="Cancel" variant="ghost" onPress={() => router.back()} style={styles.actionBtn} strongHaptic={false} />
          <Button label="Create Semester" onPress={() => void onCreate()} loading={saving} style={styles.actionBtn} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  gap: {
    marginTop: 14,
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
  },
  actionBtn: {
    flex: 1,
  },
});
