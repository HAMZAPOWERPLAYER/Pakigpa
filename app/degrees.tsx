import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Check,
  GraduationCap,
  Pencil,
  Plus,
  Scale as ScaleIcon,
  Trash2,
} from 'lucide-react-native';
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
import { scaleMaxPoints } from '@/lib/calculator';
import { formatScaleMax } from '@/lib/part5PlannerTrends';
import { part5Tokens, pluralize } from '@/lib/part5Ui';
import type { Degree, GradingScale, ScaleKind } from '@/types';

type SheetKind =
  | { kind: 'closed' }
  | { kind: 'add' }
  | { kind: 'rename'; degree: Degree }
  | { kind: 'scale'; degree: Degree }
  | { kind: 'delete'; degree: Degree };

const KIND_LABELS: Record<ScaleKind, string> = {
  absolute: 'Absolute points',
  relative: 'Relative / curve',
  percentage: 'Percentage bands',
};

/** Multi-degree management: add, switch active, rename, change scale, delete. */
export default function DegreesScreen() {
  const theme = useTheme();
  const tokens = part5Tokens(theme);
  const { height: windowHeight } = useWindowDimensions();
  const sheetScrollMax = Math.round(windowHeight * 0.68);
  const app = useApp();

  const [sheet, setSheet] = useState<SheetKind>({ kind: 'closed' });
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [addScaleId, setAddScaleId] = useState<string>(app.allScales[0]?.id ?? 'builtin-hec');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  const requestDelete = useCallback((degree: Degree) => {
    hapticWarning();
    setSheet({ kind: 'delete', degree });
  }, []);

  const confirmDelete = useCallback(async () => {
    if (sheet.kind !== 'delete' || deleting) return;
    const degree = sheet.degree;
    setDeleting(true);
    try {
      const result = await app.deleteDegree(degree.id);
      if (!result.success) {
        Alert.alert('Could not delete program', result.error.message);
        return;
      }
      hapticWarning();
      setSheet({ kind: 'closed' });
    } finally {
      setDeleting(false);
    }
  }, [app, deleting, sheet]);

  const openRename = useCallback((degree: Degree) => {
    hapticLight();
    setName(degree.name);
    setNameError(null);
    setSheet({ kind: 'rename', degree });
  }, []);

  const openScale = useCallback((degree: Degree) => {
    hapticLight();
    setSheet({ kind: 'scale', degree });
  }, []);

  const openAdd = useCallback(() => {
    hapticLight();
    setName('');
    setNameError(null);
    setSheet({ kind: 'add' });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: Degree }) => {
      const isActive = app.activeDegree?.id === item.id;
      const scale = app.resolveScale(item.scaleId);
      const semesterCount = app.semesters.filter((s) => s.degreeId === item.id).length;
      return (
        <Card
          style={[
            styles.degreeCard,
            isActive ? { borderColor: theme.colors.accent, borderWidth: 1.5 } : null,
          ]}
        >
          <Pressable
            onPress={() => setActive(item)}
            accessibilityRole="radio"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${item.name}${isActive ? ', active program' : ''}. ${scale.name}, ${semesterCount} ${semesterCount === 1 ? 'semester' : 'semesters'}. Tap to make active.`}
            style={({ pressed }) => [styles.degreeMain, { opacity: pressed ? 0.85 : 1 }]}
          >
            <View
              style={[
                styles.degreeIconTile,
                { backgroundColor: isActive ? theme.colors.accent : theme.colors.accentSoft },
              ]}
            >
              <GraduationCap size={22} color={isActive ? theme.colors.accentOn : theme.colors.accent} />
            </View>
            <View style={styles.degreeInfo}>
              <View style={styles.degreeNameRow}>
                <Text
                  style={[styles.degreeName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
                  numberOfLines={2}
                >
                  {item.name}
                </Text>
              </View>
              {isActive ? (
                <View style={[styles.activeBadge, { backgroundColor: theme.colors.successSoft }]}>
                  <Check size={11} color={theme.colors.success} />
                  <Text style={[styles.activeText, { color: theme.colors.success, fontFamily: theme.fonts.semiBold }]}>
                    Active program
                  </Text>
                </View>
              ) : null}
              <View style={styles.scaleLine}>
                <ScaleIcon size={12} color={theme.colors.textSecondary} />
                <Text style={[styles.degreeMeta, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]} numberOfLines={2}>
                  {scale.name}
                </Text>
              </View>
              <View style={styles.chipRow}>
                <View style={[styles.metaChip, { backgroundColor: tokens.surfaceMuted }]}>
                  <Text style={[styles.metaChipText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                    {pluralize(semesterCount, 'semester')}
                  </Text>
                </View>
                {item.totalCredits !== null && item.totalCredits > 0 ? (
                  <View style={[styles.metaChip, { backgroundColor: tokens.surfaceMuted }]}>
                    <Text style={[styles.metaChipText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                      {`${item.totalCredits.toFixed(0)} program credits`}
                    </Text>
                  </View>
                ) : null}
                {item.targetCgpa !== null ? (
                  <View style={[styles.metaChip, { backgroundColor: theme.colors.accentSoft }]}>
                    <Text style={[styles.metaChipText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>
                      {`Target ${item.targetCgpa.toFixed(2)}`}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
            <View
              style={[
                styles.radioOuter,
                { borderColor: isActive ? theme.colors.accent : tokens.borderStrong },
                isActive ? { backgroundColor: theme.colors.accent } : null,
              ]}
            >
              {isActive ? <Check size={13} color={theme.colors.accentOn} strokeWidth={3} /> : null}
            </View>
          </Pressable>

          <View style={[styles.actionsDivider, { backgroundColor: theme.colors.cardBorder }]} />

          <View style={styles.degreeActions}>
            <Pressable
              onPress={() => openRename(item)}
              accessibilityRole="button"
              accessibilityLabel={`Rename ${item.name}`}
              style={({ pressed }) => [styles.actionTile, { backgroundColor: tokens.surfaceMuted, opacity: pressed ? 0.7 : 1 }]}
            >
              <Pencil size={16} color={theme.colors.accent} />
              <Text style={[styles.actionTileText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                Rename
              </Text>
            </Pressable>
            <Pressable
              onPress={() => openScale(item)}
              accessibilityRole="button"
              accessibilityLabel={`Change grading scale for ${item.name}`}
              style={({ pressed }) => [styles.actionTile, { backgroundColor: tokens.surfaceMuted, opacity: pressed ? 0.7 : 1 }]}
            >
              <ScaleIcon size={16} color={theme.colors.accent} />
              <Text style={[styles.actionTileText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                Scale
              </Text>
            </Pressable>
            <Pressable
              onPress={() => requestDelete(item)}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${item.name}`}
              style={({ pressed }) => [styles.actionTile, { backgroundColor: theme.colors.dangerSoft, opacity: pressed ? 0.7 : 1 }]}
            >
              <Trash2 size={16} color={theme.colors.danger} />
              <Text style={[styles.actionTileText, { color: theme.colors.danger, fontFamily: theme.fonts.semiBold }]}>
                Delete
              </Text>
            </Pressable>
          </View>
        </Card>
      );
    },
    [app, setActive, openRename, openScale, requestDelete, theme, tokens],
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
            message="Add your first degree program to start tracking GPA, semesters and grading scales."
          />
        }
        ListHeaderComponent={
          <Button
            label="Add Program"
            size="lg"
            onPress={openAdd}
            icon={<Plus size={18} color={theme.colors.accentOn} />}
            style={styles.addBtn}
          />
        }
        ListFooterComponent={
          <Text style={[styles.footNote, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
            Tap a program card to make it active. Each program keeps its own semesters, courses and grading scale.
          </Text>
        }
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />

      {/* Add program */}
      <ModalSheet visible={sheet.kind === 'add'} onClose={() => setSheet({ kind: 'closed' })} accessibilityLabel="Add program">
        <ScrollView
          style={{ maxHeight: sheetScrollMax }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Add program
          </Text>
          <Text style={[styles.sheetSub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
            Give the program the name on your university records.
          </Text>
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
          <Text style={[styles.scalePickLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
            Grading scale
          </Text>
          <View style={styles.scalePickList}>
            {app.allScales.map((s) => (
              <ScalePickerRow
                key={s.id}
                scale={s}
                selected={addScaleId === s.id}
                onSelect={() => {
                  hapticSelection();
                  setAddScaleId(s.id);
                }}
              />
            ))}
          </View>
          <View style={styles.sheetActions}>
            <Button label="Cancel" variant="ghost" onPress={() => setSheet({ kind: 'closed' })} style={styles.sheetBtn} strongHaptic={false} />
            <Button label="Add Program" onPress={() => void onAdd()} loading={saving} style={styles.sheetBtn} />
          </View>
        </ScrollView>
      </ModalSheet>

      {/* Rename program */}
      <ModalSheet visible={sheet.kind === 'rename'} onClose={() => setSheet({ kind: 'closed' })} accessibilityLabel="Rename program">
        <ScrollView
          style={{ maxHeight: sheetScrollMax }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Rename program
          </Text>
          <TextField
            label="Program name"
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (nameError) setNameError(null);
            }}
            placeholder="e.g. BS Software Engineering"
            maxLength={80}
            accessibilityLabel="Program name"
            error={nameError}
          />
          <View style={styles.sheetActions}>
            <Button label="Cancel" variant="ghost" onPress={() => setSheet({ kind: 'closed' })} style={styles.sheetBtn} strongHaptic={false} />
            <Button label="Save" onPress={() => void onRename()} loading={saving} style={styles.sheetBtn} />
          </View>
        </ScrollView>
      </ModalSheet>

      {/* Change scale */}
      <ModalSheet visible={sheet.kind === 'scale'} onClose={() => setSheet({ kind: 'closed' })} accessibilityLabel="Change grading scale">
        <ScrollView
          style={{ maxHeight: sheetScrollMax }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Grading scale
          </Text>
          <Text style={[styles.sheetSub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
            {sheet.kind === 'scale'
              ? `Applied to ${sheet.degree.name} — grade-to-point mapping changes, saved grades stay the same.`
              : ''}
          </Text>
          <View style={styles.scalePickList}>
            {app.allScales.map((s) => {
              const selected = sheet.kind === 'scale' && sheet.degree.scaleId === s.id;
              return (
                <ScalePickerRow
                  key={s.id}
                  scale={s}
                  selected={selected}
                  onSelect={() => {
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
                />
              );
            })}
          </View>
        </ScrollView>
      </ModalSheet>

      {/* Delete confirmation */}
      <ModalSheet visible={sheet.kind === 'delete'} onClose={() => (deleting ? undefined : setSheet({ kind: 'closed' }))} accessibilityLabel="Delete program confirmation">
        <View>
          <View style={[styles.deleteIconTile, { backgroundColor: theme.colors.dangerSoft }]}>
            <Trash2 size={24} color={theme.colors.danger} />
          </View>
          <Text style={[styles.sheetTitle, styles.deleteTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            Delete program?
          </Text>
          <Text style={[styles.deleteMessage, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
            {sheet.kind === 'delete'
              ? `“${sheet.degree.name}” and all of its semesters, courses and GPA history will be permanently deleted. This cannot be undone.`
              : ''}
          </Text>
          <View style={styles.sheetActions}>
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => setSheet({ kind: 'closed' })}
              style={styles.sheetBtn}
              disabled={deleting}
              strongHaptic={false}
            />
            <Button
              label={deleting ? 'Deleting…' : 'Delete program'}
              variant="danger"
              onPress={() => void confirmDelete()}
              loading={deleting}
              style={styles.sheetBtn}
            />
          </View>
        </View>
      </ModalSheet>
    </Screen>
  );
}

interface ScalePickerRowProps {
  readonly scale: GradingScale;
  readonly selected: boolean;
  readonly onSelect: () => void;
}

function ScalePickerRow({ scale, selected, onSelect }: ScalePickerRowProps) {
  const theme = useTheme();
  const tokens = part5Tokens(theme);
  const maxPoints = scaleMaxPoints(scale);
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${scale.name}${scale.university ? `, ${scale.university}` : ''}, ${KIND_LABELS[scale.kind]}, ${scale.grades.length} grades, maximum ${formatScaleMax(maxPoints)} points`}
      style={({ pressed }) => [
        styles.scalePickRow,
        {
          borderColor: selected ? theme.colors.accent : tokens.borderStrong,
          backgroundColor: selected ? theme.colors.accentSoft : theme.colors.card,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.scalePickInfo}>
        <Text style={[styles.scalePickName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]} numberOfLines={2}>
          {scale.name}
        </Text>
        <Text style={[styles.scalePickMeta, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]} numberOfLines={2}>
          {`${scale.university ?? KIND_LABELS[scale.kind]} · ${scale.grades.length} grades · max ${formatScaleMax(maxPoints)}`}
        </Text>
      </View>
      <View
        style={[
          styles.radioOuter,
          { borderColor: selected ? theme.colors.accent : tokens.borderStrong },
          selected ? { backgroundColor: theme.colors.accent } : null,
        ]}
      >
        {selected ? <Check size={13} color={theme.colors.accentOn} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 36,
  },
  addBtn: {
    marginBottom: 16,
  },
  degreeCard: {
    marginBottom: 12,
    padding: 16,
  },
  degreeMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  degreeIconTile: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  degreeInfo: {
    flex: 1,
    minWidth: 0,
  },
  degreeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  degreeName: {
    fontSize: 16.5,
    lineHeight: 23,
    flexShrink: 1,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    marginTop: 7,
  },
  activeText: {
    fontSize: 11,
  },
  scaleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 7,
  },
  degreeMeta: {
    fontSize: 12.5,
    lineHeight: 18,
    flexShrink: 1,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 9,
  },
  metaChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaChipText: {
    fontSize: 11.5,
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  actionsDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 13,
  },
  degreeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionTile: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  actionTileText: {
    fontSize: 13,
  },
  footNote: {
    fontSize: 12.5,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 14,
    paddingHorizontal: 16,
  },
  sheetTitle: {
    fontSize: 19,
    lineHeight: 25,
    marginBottom: 6,
  },
  sheetSub: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  scalePickLabel: {
    fontSize: 13,
    marginTop: 16,
    marginBottom: 10,
  },
  scalePickList: {
    gap: 9,
  },
  scalePickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 56,
  },
  scalePickInfo: {
    flex: 1,
    minWidth: 0,
  },
  scalePickName: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  scalePickMeta: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  sheetBtn: {
    flex: 1,
  },
  deleteIconTile: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  deleteTitle: {
    marginBottom: 8,
  },
  deleteMessage: {
    fontSize: 14,
    lineHeight: 21,
  },
});
