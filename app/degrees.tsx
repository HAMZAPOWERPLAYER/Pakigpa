import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, GraduationCap, Pencil, Plus, Scale, Trash2 } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { EmptyState } from '@/ui/components/EmptyState';
import { ModalSheet } from '@/ui/components/ModalSheet';
import { TextField } from '@/ui/components/TextField';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { degreeInputSchema, zodFieldErrors } from '@/lib/validation';
import { hapticLight, hapticSelection, hapticSuccess, hapticWarning } from '@/lib/haptics';
import type { Degree } from '@/types';

type SheetKind =
  | { kind: 'closed' }
  | { kind: 'add' }
  | { kind: 'rename'; degree: Degree }
  | { kind: 'scale'; degree: Degree };

/** Multi-degree management: add, switch active, rename, change scale, delete. */
export default function DegreesScreen() {
  const theme = useTheme();
  const app = useApp();

  const [sheet, setSheet] = useState<SheetKind>({ kind: 'closed' });
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [addScaleId, setAddScaleId] = useState<string>(app.allScales[0]?.id ?? 'builtin-hec');
  const [saving, setSaving] = useState(false);

  const setActive = useCallback(
    (degree: Degree) => {
      hapticSelection();
      void (async () => {
        const result = await app.setSettings({ activeDegreeId: degree.id });
        if (!result.success) {
          Alert.alert('Could not switch program', result.error.message);
        }
      })();
    },
    [app],
  );

  const onAdd = useCallback(async () => {
    const parsed = degreeInputSchema.safeParse({ name });
    if (!parsed.success) {
      setNameError(zodFieldErrors(parsed.error).name ?? 'Invalid name');
      return;
    }
    setSaving(true);
    try {
      const result = await app.addDegree(parsed.data, addScaleId);
      if (result.success) {
        hapticLight();
        setSheet({ kind: 'closed' });
        setName('');
        setNameError(null);
      } else {
        setNameError(result.error.message);
      }
    } finally {
      setSaving(false);
    }
  }, [app, addScaleId, name]);

  const onRename = useCallback(async () => {
    if (sheet.kind !== 'rename') return;
    const parsed = degreeInputSchema.safeParse({ name });
    if (!parsed.success) {
      setNameError(zodFieldErrors(parsed.error).name ?? 'Invalid name');
      return;
    }
    setSaving(true);
    try {
      const result = await app.renameDegree(sheet.degree.id, parsed.data.name);
      if (!result.success) {
        setNameError(result.error.message);
        return;
      }
      hapticSuccess();
      setSheet({ kind: 'closed' });
      setName('');
      setNameError(null);
    } finally {
      setSaving(false);
    }
  }, [app, name, sheet]);

  const onDelete = useCallback(
    (degree: Degree) => {
      hapticWarning();
      Alert.alert(
        'Delete program?',
        `“${degree.name}” and all of its semesters and courses will be permanently deleted.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                const result = await app.deleteDegree(degree.id);
                if (!result.success) {
                  Alert.alert('Could not delete program', result.error.message);
                }
              })();
            },
          },
        ],
      );
    },
    [app],
  );

  const renderItem = useCallback(
    ({ item }: { item: Degree }) => {
      const isActive = app.activeDegree?.id === item.id;
      const scale = app.resolveScale(item.scaleId);
      const semesterCount = app.semesters.filter((s) => s.degreeId === item.id).length;
      return (
        <Card style={styles.degreeCard}>
          <Pressable
            onPress={() => setActive(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}${isActive ? ', active program' : ''}. Tap to make active.`}
            style={styles.degreeMain}
          >
            <View style={styles.degreeInfo}>
              <View style={styles.degreeNameRow}>
                <Text style={[styles.degreeName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]} numberOfLines={1}>
                  {item.name}
                </Text>
                {isActive ? (
                  <View style={[styles.activeBadge, { backgroundColor: theme.colors.successSoft }]}>
                    <Check size={12} color={theme.colors.success} />
                    <Text style={[styles.activeText, { color: theme.colors.success, fontFamily: theme.fonts.medium }]}>Active</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.degreeMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                {scale.name} · {semesterCount} {semesterCount === 1 ? 'semester' : 'semesters'}
              </Text>
            </View>
          </Pressable>
          <View style={styles.degreeActions}>
            <Pressable
              onPress={() => {
                hapticLight();
                setName(item.name);
                setNameError(null);
                setSheet({ kind: 'rename', degree: item });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Rename ${item.name}`}
              style={styles.iconBtn}
              hitSlop={4}
            >
              <Pencil size={17} color={theme.colors.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => {
                hapticLight();
                setSheet({ kind: 'scale', degree: item });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Change grading scale for ${item.name}`}
              style={styles.iconBtn}
              hitSlop={4}
            >
              <Scale size={17} color={theme.colors.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => onDelete(item)}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${item.name}`}
              style={styles.iconBtn}
              hitSlop={4}
            >
              <Trash2 size={17} color={theme.colors.danger} />
            </Pressable>
          </View>
        </Card>
      );
    },
    [app, onDelete, setActive, theme],
  );

  return (
    <Screen>
      <Header title="Programs & Degrees" subtitle="Track more than one program" />
      <FlatList
        data={[...app.degrees]}
        keyExtractor={(d) => d.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <EmptyState
            icon={<GraduationCap size={34} color={theme.colors.accent} />}
            title="No programs yet"
            message="Add your first degree program to start tracking GPA."
          />
        }
        ListHeaderComponent={
          <Button
            label="Add Program"
            size="lg"
            onPress={() => {
              hapticLight();
              setName('');
              setNameError(null);
              setSheet({ kind: 'add' });
            }}
            icon={<Plus size={18} color={theme.colors.accentOn} />}
            style={styles.addBtn}
          />
        }
        ListFooterComponent={
          <Text style={[styles.footNote, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
            Tap a program to make it active. Each program keeps its own semesters, courses and grading scale.
          </Text>
        }
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      />

      {/* Add program */}
      <ModalSheet visible={sheet.kind === 'add'} onClose={() => setSheet({ kind: 'closed' })} accessibilityLabel="Add program">
        <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>Add program</Text>
        <TextField
          label="Program name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (nameError) setNameError(null);
          }}
          placeholder="e.g. BS Computer Science"
          maxLength={80}
          accessibilityLabel="Program name"
          error={nameError}
        />
        <Text style={[styles.scalePickLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>Grading scale</Text>
        <View style={styles.scalePickList}>
          {app.allScales.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => {
                hapticSelection();
                setAddScaleId(s.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: addScaleId === s.id }}
              accessibilityLabel={`${s.name}${s.university ? `, ${s.university}` : ''}`}
              style={[
                styles.scalePickRow,
                {
                  borderColor: addScaleId === s.id ? theme.colors.accent : theme.colors.cardBorder,
                  backgroundColor: addScaleId === s.id ? theme.colors.accentSoft : 'transparent',
                },
              ]}
            >
              <Text style={[styles.scalePickName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]} numberOfLines={1}>
                {s.name}
              </Text>
              {addScaleId === s.id ? <Check size={16} color={theme.colors.accent} /> : null}
            </Pressable>
          ))}
        </View>
        <View style={styles.sheetActions}>
          <Button label="Cancel" variant="ghost" onPress={() => setSheet({ kind: 'closed' })} style={styles.sheetBtn} strongHaptic={false} />
          <Button label="Add Program" onPress={() => void onAdd()} loading={saving} style={styles.sheetBtn} />
        </View>
      </ModalSheet>

      {/* Rename program */}
      <ModalSheet visible={sheet.kind === 'rename'} onClose={() => setSheet({ kind: 'closed' })} accessibilityLabel="Rename program">
        <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>Rename program</Text>
        <TextField
          label="Program name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (nameError) setNameError(null);
          }}
          maxLength={80}
          accessibilityLabel="Program name"
          error={nameError}
        />
        <View style={styles.sheetActions}>
          <Button label="Cancel" variant="ghost" onPress={() => setSheet({ kind: 'closed' })} style={styles.sheetBtn} strongHaptic={false} />
          <Button label="Save" onPress={() => void onRename()} loading={saving} style={styles.sheetBtn} />
        </View>
      </ModalSheet>

      {/* Change scale */}
      <ModalSheet visible={sheet.kind === 'scale'} onClose={() => setSheet({ kind: 'closed' })} accessibilityLabel="Change grading scale">
        <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>Grading scale</Text>
        <Text style={[styles.sheetSub, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
          Applied to {sheet.kind === 'scale' ? sheet.degree.name : ''} — affects how grades map to points.
        </Text>
        <View style={styles.scalePickList}>
          {app.allScales.map((s) => {
            const selected = sheet.kind === 'scale' && sheet.degree.scaleId === s.id;
            return (
              <Pressable
                key={s.id}
                onPress={() => {
                  if (sheet.kind !== 'scale') return;
                  const degreeId = sheet.degree.id;
                  hapticSelection();
                  void (async () => {
                    const result = await app.setDegreeScale(degreeId, s.id);
                    if (!result.success) {
                      Alert.alert('Could not change grading scale', result.error.message);
                      return;
                    }
                    setSheet({ kind: 'closed' });
                  })();
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${s.name}${s.university ? `, ${s.university}` : ''}`}
                style={[
                  styles.scalePickRow,
                  {
                    borderColor: selected ? theme.colors.accent : theme.colors.cardBorder,
                    backgroundColor: selected ? theme.colors.accentSoft : 'transparent',
                  },
                ]}
              >
                <Text style={[styles.scalePickName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]} numberOfLines={1}>
                  {s.name}
                </Text>
                {selected ? <Check size={16} color={theme.colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ModalSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  addBtn: {
    marginBottom: 16,
  },
  degreeCard: {
    marginBottom: 10,
  },
  degreeMain: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  degreeInfo: {
    flex: 1,
  },
  degreeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  degreeName: {
    fontSize: 16,
    flexShrink: 1,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activeText: {
    fontSize: 11,
  },
  degreeMeta: {
    fontSize: 12,
    marginTop: 3,
  },
  degreeActions: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 8,
    justifyContent: 'flex-end',
  },
  iconBtn: {
    width: 44,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 18,
    marginBottom: 12,
  },
  sheetSub: {
    fontSize: 13,
    marginBottom: 12,
  },
  scalePickLabel: {
    fontSize: 13,
    marginTop: 16,
    marginBottom: 8,
  },
  scalePickList: {
    gap: 8,
    maxHeight: 320,
  },
  scalePickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  scalePickName: {
    fontSize: 14,
    flex: 1,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  sheetBtn: {
    flex: 1,
  },
  footNote: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 12,
  },
});
