import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus, Trash2, Wand2 } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { TextField } from '@/ui/components/TextField';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { BUILTIN_SCALES } from '@/lib/builtinScales';
import { customScaleSchema, parseNumber, zodFieldErrors } from '@/lib/validation';
import { hapticLight, hapticSelection, hapticSuccess } from '@/lib/haptics';

interface RowState {
  readonly key: string;
  letterText: string;
  pointsText: string;
  minText: string;
  maxText: string;
}

let rowSeq = 0;
const makeRowKey = (): string => {
  rowSeq += 1;
  return `r${Date.now()}-${rowSeq}`;
};

const emptyRow = (): RowState => ({ key: makeRowKey(), letterText: '', pointsText: '', minText: '', maxText: '' });

/**
 * Custom grading scale builder. Users define letter → points mappings with
 * optional percentage bands; the whole table is Zod-validated on save.
 */
export default function ScaleBuilderScreen() {
  const theme = useTheme();
  const router = useRouter();
  const app = useApp();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = typeof params.id === 'string' ? params.id : null;

  const editing = useMemo(
    () => (editingId ? app.customScales.find((s) => s.id === editingId) ?? null : null),
    [app.customScales, editingId],
  );

  // Edit-request guard: a scale id that is not in the loaded custom scales
  // (deleted elsewhere, stale link) must not silently become CREATE mode.
  const editingMissing = editingId !== null && editing === null;

  const [name, setName] = useState(editing?.name ?? '');
  const [university, setUniversity] = useState(editing?.university ?? '');
  const [kind, setKind] = useState<'absolute' | 'relative' | 'percentage'>(editing?.kind ?? 'absolute');
  const [rows, setRows] = useState<RowState[]>(
    editing
      ? editing.grades.map((g) => ({
          key: makeRowKey(),
          letterText: g.letter,
          pointsText: String(g.points),
          minText: g.minPct === null ? '' : String(g.minPct),
          maxText: g.maxPct === null ? '' : String(g.maxPct),
        }))
      : [emptyRow(), emptyRow(), emptyRow()],
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const addRow = () => {
    hapticLight();
    setRows((prev) => [...prev, emptyRow()]);
  };

  const removeRow = (key: string) => {
    hapticLight();
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  };

  const updateRow = (key: string, patch: Partial<RowState>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const loadTemplate = () => {
    hapticLight();
    const hec = BUILTIN_SCALES[0];
    if (!hec) return;
    setRows(
      hec.grades.map((g) => ({
        key: makeRowKey(),
        letterText: g.letter,
        pointsText: String(g.points),
        minText: g.minPct === null ? '' : String(g.minPct),
        maxText: g.maxPct === null ? '' : String(g.maxPct),
      })),
    );
  };

  const onSave = async () => {
    if (editingMissing) return;
    setFormError(null);

    const parsedRows = rows.map((r) => {
      const minRaw = r.minText.trim();
      const maxRaw = r.maxText.trim();
      return {
        letter: r.letterText.trim(),
        points: parseNumber(r.pointsText),
        minPct: minRaw.length === 0 ? null : parseNumber(minRaw),
        maxPct: maxRaw.length === 0 ? null : parseNumber(maxRaw),
        minInvalid: minRaw.length > 0 && parseNumber(minRaw) === null,
        maxInvalid: maxRaw.length > 0 && parseNumber(maxRaw) === null,
        _key: r.key,
      };
    });

    let rowsValid = true;
    for (const r of parsedRows) {
      if (r.letter.length === 0 || r.points === null || r.minInvalid || r.maxInvalid) {
        rowsValid = false;
      }
    }

    if (!rowsValid) {
      setFormError('Fix the highlighted grade rows — every row needs a letter and numeric points, and bands must be numeric or blank.');
      return;
    }

    const validRows: { letter: string; points: number; minPct: number | null; maxPct: number | null }[] = [];
    for (const r of parsedRows) {
      if (r.points === null) continue;
      validRows.push({ letter: r.letter, points: r.points, minPct: r.minPct, maxPct: r.maxPct });
    }

    // Band integrity: when bands are used, every 0-100 must be covered by
    // exactly one band, with no overlaps and no gaps.
    const banded = validRows.filter((g) => g.minPct !== null || g.maxPct !== null);
    const fullyBanded = banded.length === validRows.length && banded.every((g) => g.minPct !== null);
    if (banded.length > 0 && fullyBanded) {
      const sorted = [...banded].sort((a, b) => (a.minPct ?? 0) - (b.minPct ?? 0));
      // Epsilon absorbs JS floating-point drift (e.g. 70.99 + 0.01 >
      // 71.0), which would otherwise reject valid contiguous tables.
      const EPS = 0.005;
      let cursor = 0;
      let bandsValid = true;
      for (const g of sorted) {
        const min = g.minPct ?? 0;
        if (min < cursor - EPS) {
          bandsValid = false; // overlap
          break;
        }
        if (min > cursor + EPS) {
          bandsValid = false; // gap
          break;
        }
        cursor = (g.maxPct ?? 100) + 0.01;
      }
      if (cursor < 100 - EPS) bandsValid = false;
      if (!bandsValid) {
        setFormError('Percentage bands must cover 0-100 exactly once — no overlaps and no gaps.');
        return;
      }
    } else if (banded.length > 0 && banded.length !== validRows.length) {
      setFormError('Use percentage bands on all grades, or on none — mixed tables are ambiguous.');
      return;
    }

    const result = customScaleSchema.safeParse({
      name: name.trim(),
      university: university.trim().length > 0 ? university.trim() : null,
      kind,
      grades: validRows,
    });

    if (!result.success) {
      setFormError(zodFieldErrors(result.error)._form ?? 'Please fix the highlighted fields.');
      return;
    }

    setSaving(true);
    try {
      const saved = await app.saveCustomScale(result.data, editingId ?? undefined);
      if (!saved.success) {
        setFormError(saved.error.message);
        return;
      }
      hapticSuccess();
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen noAnimation>
      <Header title={editing ? 'Edit Scale' : 'Custom Scale Builder'} subtitle={editing ? editing.name : 'Define your university table'} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card>
          <TextField
            label="Scale name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. My University Scheme"
            maxLength={60}
            accessibilityLabel="Scale name"
          />
          <TextField
            label="University / department (optional)"
            value={university}
            onChangeText={setUniversity}
            placeholder="e.g. Dept. of Electrical Engineering"
            maxLength={80}
            accessibilityLabel="University or department, optional"
            containerStyle={styles.gap}
          />
          <Text style={[styles.kindLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>Scale type</Text>
          <View style={styles.kindRow} accessibilityRole="radiogroup" accessibilityLabel="Scale type">
            {(['absolute', 'relative', 'percentage'] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => {
                  hapticSelection();
                  setKind(k);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: kind === k }}
                accessibilityLabel={`${k} scale type`}
                style={[
                  styles.kindBtn,
                  {
                    backgroundColor: kind === k ? theme.colors.accent : 'transparent',
                    borderColor: kind === k ? theme.colors.accent : theme.colors.cardBorder,
                  },
                ]}
              >
                <Text
                  style={{
                    color: kind === k ? theme.colors.accentOn : theme.colors.textPrimary,
                    fontFamily: theme.fonts.medium,
                    fontSize: 12,
                    textTransform: 'capitalize',
                  }}
                >
                  {k}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card style={styles.gradesCard}>
          <View style={styles.gradesHeader}>
            <Text style={[styles.gradesTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
              Grades ({rows.length})
            </Text>
            <Button label="Use HEC template" variant="ghost" strongHaptic={false} onPress={loadTemplate} icon={<Wand2 size={14} color={theme.colors.textPrimary} />} />
          </View>
          <View style={styles.rowHead}>
            <Text style={[styles.rowHeadText, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>Letter</Text>
            <Text style={[styles.rowHeadText, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>Points</Text>
            <Text style={[styles.rowHeadText, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>Min %</Text>
            <Text style={[styles.rowHeadText, { color: theme.colors.textTertiary, fontFamily: theme.fonts.medium }]}>Max %</Text>
            <View style={styles.rowHeadSpacer} />
          </View>
          {rows.map((row, index) => (
            <View key={row.key} style={styles.gradeRow}>
              <TextField
                value={row.letterText}
                onChangeText={(t) => updateRow(row.key, { letterText: t.toUpperCase() })}
                placeholder="A+"
                maxLength={8}
                autoCapitalize="characters"
                accessibilityLabel={`Grade ${index + 1} letter`}
                style={styles.cell}
              />
              <TextField
                value={row.pointsText}
                onChangeText={(t) => updateRow(row.key, { pointsText: t })}
                placeholder="4.0"
                keyboardType="decimal-pad"
                accessibilityLabel={`Grade ${index + 1} points`}
                style={styles.cell}
              />
              <TextField
                value={row.minText}
                onChangeText={(t) => updateRow(row.key, { minText: t })}
                placeholder="90"
                keyboardType="decimal-pad"
                accessibilityLabel={`Grade ${index + 1} minimum marks percent, optional`}
                style={styles.cell}
              />
              <TextField
                value={row.maxText}
                onChangeText={(t) => updateRow(row.key, { maxText: t })}
                placeholder="—"
                keyboardType="decimal-pad"
                accessibilityLabel={`Grade ${index + 1} maximum marks percent, optional`}
                style={styles.cell}
              />
              <Pressable
                onPress={() => removeRow(row.key)}
                accessibilityRole="button"
                accessibilityLabel={`Remove grade row ${index + 1}`}
                style={styles.removeCell}
                hitSlop={4}
              >
                <Trash2 size={16} color={theme.colors.danger} />
              </Pressable>
            </View>
          ))}
          <Button label="Add grade row" variant="ghost" onPress={addRow} icon={<Plus size={16} color={theme.colors.textPrimary} />} />
          <Text style={[styles.bandHint, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
            Leave Min/Max blank for grades without percentage bands. Leave Max blank for your top grade.
          </Text>
        </Card>

        {formError ? (
          <Text style={[styles.formError, { color: theme.colors.danger, fontFamily: theme.fonts.medium }]} accessibilityRole="alert">
            {formError}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <Button label="Cancel" variant="ghost" onPress={() => router.back()} style={styles.actionBtn} strongHaptic={false} />
          <Button label={editing ? 'Save Changes' : 'Create Scale'} onPress={() => void onSave()} loading={saving} style={styles.actionBtn} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  gap: {
    marginTop: 14,
  },
  kindLabel: {
    fontSize: 13,
    marginTop: 16,
    marginBottom: 8,
  },
  kindRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kindBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradesCard: {
    marginTop: 14,
  },
  gradesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  gradesTitle: {
    fontSize: 15,
  },
  rowHead: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  rowHeadText: {
    flex: 1,
    fontSize: 11,
  },
  rowHeadSpacer: {
    width: 30,
  },
  gradeRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'flex-end',
    marginBottom: 6,
  },
  cell: {
    flex: 1,
  },
  removeCell: {
    width: 30,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bandHint: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
  },
  formError: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
    paddingHorizontal: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  actionBtn: {
    flex: 1,
  },
});
