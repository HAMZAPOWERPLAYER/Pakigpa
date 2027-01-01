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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, Info, Plus, Trash2, Wand2 } from 'lucide-react-native';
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
import { part5Tokens } from '@/lib/part5Ui';
import { builderKindDescription, builderKindLabel, builderRowErrors } from '@/lib/part5ScaleBuilder';
import type { ScaleKind } from '@/types';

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

const KIND_ORDER: readonly ScaleKind[] = ['absolute', 'percentage', 'relative'];

/**
 * Custom grading scale builder. Users define letter → points mappings with
 * optional percentage bands; the whole table is Zod-validated on save.
 */
export default function ScaleBuilderScreen() {
  const theme = useTheme();
  const tokens = part5Tokens(theme);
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
  const [kind, setKind] = useState<ScaleKind>(editing?.kind ?? 'absolute');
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
  // UI-only: reveals required-field inline messages after a save attempt.
  const [attempted, setAttempted] = useState(false);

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
    setAttempted(true);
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
      <Header
        title={editing ? 'Edit Scale' : 'Custom Scale Builder'}
        subtitle={editing ? editing.name : 'Define your university table'}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {editingMissing ? (
            <View style={[styles.missingBanner, { backgroundColor: theme.colors.warningSoft }]} accessibilityRole="alert">
              <AlertTriangle size={18} color={theme.colors.warning} />
              <Text style={[styles.missingText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                This scale could not be found on this device. You can review the form, but saving is disabled.
              </Text>
            </View>
          ) : null}

          {/* Basics */}
          <Card>
            <Text style={[styles.cardTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
              Scale details
            </Text>
            <TextField
              label="Scale name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. My University Scheme"
              maxLength={60}
              accessibilityLabel="Scale name"
              returnKeyType="next"
            />
            <TextField
              label="University / department (optional)"
              value={university}
              onChangeText={setUniversity}
              placeholder="e.g. Dept. of Electrical Engineering"
              maxLength={80}
              accessibilityLabel="University or department, optional"
              containerStyle={styles.fieldGap}
              returnKeyType="next"
            />

            <Text style={[styles.kindLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
              Scale type
            </Text>
            <View style={styles.kindList} accessibilityRole="radiogroup" accessibilityLabel="Scale type">
              {KIND_ORDER.map((k) => {
                const selected = kind === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => {
                      hapticSelection();
                      setKind(k);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${builderKindLabel(k)}: ${builderKindDescription(k)}`}
                    style={({ pressed }) => [
                      styles.kindRow,
                      {
                        backgroundColor: selected ? theme.colors.accentSoft : tokens.surfaceMuted,
                        borderColor: selected ? theme.colors.accent : 'transparent',
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.kindRadio,
                        { borderColor: selected ? theme.colors.accent : tokens.borderStrong },
                        selected ? { backgroundColor: theme.colors.accent } : null,
                      ]}
                    >
                      {selected ? (
                        <View style={[styles.kindRadioDot, { backgroundColor: theme.colors.accentOn }]} />
                      ) : null}
                    </View>
                    <View style={styles.kindTextWrap}>
                      <Text style={[styles.kindName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                        {builderKindLabel(k)}
                      </Text>
                      <Text style={[styles.kindDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                        {builderKindDescription(k)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* Grade bands */}
          <Card style={styles.gradesCard}>
            <View style={styles.gradesHeader}>
              <View style={styles.gradesTitleWrap}>
                <Text style={[styles.cardTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                  Grade bands
                </Text>
                <View style={[styles.countPill, { backgroundColor: theme.colors.accentSoft }]}>
                  <Text style={[styles.countPillText, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>
                    {rows.length}
                  </Text>
                </View>
              </View>
              <Button
                label="HEC template"
                variant="ghost"
                size="md"
                strongHaptic={false}
                onPress={loadTemplate}
                icon={<Wand2 size={14} color={theme.colors.accent} />}
                accessibilityLabel="Fill rows from the HEC template"
              />
            </View>
            <Text style={[styles.gradesSubtitle, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              One row per grade, from highest to lowest. Points are what the GPA calculation uses.
            </Text>

            <View style={styles.rowsStack}>
              {rows.map((row, index) => {
                const errors = builderRowErrors(row, attempted);
                const previewLetter = row.letterText.trim().toUpperCase();
                return (
                  <View
                    key={row.key}
                    style={[
                      styles.gradeRowCard,
                      {
                        backgroundColor: tokens.surfaceMuted,
                        borderColor:
                          attempted && (errors.letter || errors.points || errors.min || errors.max)
                            ? theme.colors.dangerSoft
                            : tokens.borderStrong,
                      },
                    ]}
                  >
                    <View style={styles.gradeRowHeader}>
                      <View style={[styles.gradeIndexBadge, { backgroundColor: theme.colors.accent }]}>
                        <Text style={[styles.gradeIndexText, { color: theme.colors.accentOn, fontFamily: theme.fonts.bold }]}>
                          {index + 1}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.letterPreview,
                          { backgroundColor: theme.colors.card, borderColor: tokens.borderStrong },
                        ]}
                      >
                        <Text
                          style={[
                            styles.letterPreviewText,
                            { color: previewLetter ? theme.colors.accent : theme.colors.textTertiary, fontFamily: theme.fonts.bold },
                          ]}
                          numberOfLines={1}
                        >
                          {previewLetter || '—'}
                        </Text>
                      </View>
                      <Text style={[styles.gradeRowTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                        Grade {index + 1}
                      </Text>
                      <View style={styles.gradeRowSpacer} />
                      <Pressable
                        onPress={() => removeRow(row.key)}
                        disabled={rows.length <= 1}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove grade row ${index + 1}`}
                        accessibilityState={{ disabled: rows.length <= 1 }}
                        style={({ pressed }) => [
                          styles.removeCell,
                          {
                            backgroundColor: theme.colors.dangerSoft,
                            opacity: rows.length <= 1 ? 0.4 : pressed ? 0.7 : 1,
                          },
                        ]}
                        hitSlop={4}
                      >
                        <Trash2 size={16} color={theme.colors.danger} />
                      </Pressable>
                    </View>

                    <View style={styles.fieldGrid}>
                      <View style={styles.gridCell}>
                        <TextField
                          label="Letter"
                          value={row.letterText}
                          onChangeText={(t) => updateRow(row.key, { letterText: t.toUpperCase() })}
                          placeholder="A+"
                          maxLength={8}
                          autoCapitalize="characters"
                          accessibilityLabel={`Grade ${index + 1} letter`}
                          error={errors.letter}
                        />
                      </View>
                      <View style={styles.gridCell}>
                        <TextField
                          label="Points"
                          value={row.pointsText}
                          onChangeText={(t) => updateRow(row.key, { pointsText: t })}
                          placeholder="4.00"
                          keyboardType="decimal-pad"
                          accessibilityLabel={`Grade ${index + 1} grade points`}
                          error={errors.points}
                        />
                      </View>
                      <View style={styles.gridCell}>
                        <TextField
                          label="Min marks %"
                          value={row.minText}
                          onChangeText={(t) => updateRow(row.key, { minText: t })}
                          placeholder="e.g. 85"
                          keyboardType="decimal-pad"
                          accessibilityLabel={`Grade ${index + 1} minimum marks percent, optional`}
                          helper={errors.min ? undefined : '0–100'}
                          error={errors.min}
                        />
                      </View>
                      <View style={styles.gridCell}>
                        <TextField
                          label="Max marks %"
                          value={row.maxText}
                          onChangeText={(t) => updateRow(row.key, { maxText: t })}
                          placeholder="e.g. 100"
                          keyboardType="decimal-pad"
                          accessibilityLabel={`Grade ${index + 1} maximum marks percent, optional`}
                          helper={errors.max ? undefined : 'Leave blank for top grade'}
                          error={errors.max}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            <Button
              label="Add grade row"
              variant="secondary"
              size="lg"
              onPress={addRow}
              icon={<Plus size={16} color={theme.colors.accent} />}
              style={styles.addRowBtn}
            />

            <View style={[styles.bandHint, { backgroundColor: tokens.surfaceMuted }]}>
              <Info size={15} color={theme.colors.accent} style={styles.bandHintIcon} />
              <Text style={[styles.bandHintText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                Leave Min/Max blank for grades without percentage bands. Leave Max blank for your top grade. A fully banded table must cover 0–100 exactly once, with no gaps or overlaps.
              </Text>
            </View>
          </Card>

          {formError ? (
            <View style={[styles.formErrorCard, { backgroundColor: theme.colors.dangerSoft }]} accessibilityRole="alert">
              <AlertTriangle size={18} color={theme.colors.danger} style={styles.bannerIcon} />
              <Text style={[styles.formError, { color: theme.colors.danger, fontFamily: theme.fonts.semiBold }]}>
                {formError}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button
              label="Cancel"
              variant="ghost"
              size="lg"
              onPress={() => router.back()}
              style={styles.actionBtn}
              strongHaptic={false}
            />
            <Button
              label={editing ? 'Save Changes' : 'Create Scale'}
              size="lg"
              onPress={() => void onSave()}
              loading={saving}
              disabled={editingMissing}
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
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 40,
  },
  missingBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  missingText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  fieldGap: {
    marginTop: 14,
  },
  kindLabel: {
    fontSize: 13,
    marginTop: 18,
    marginBottom: 10,
  },
  kindList: {
    gap: 9,
  },
  kindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 56,
  },
  kindRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  kindTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  kindName: {
    fontSize: 14,
    lineHeight: 20,
  },
  kindDesc: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  gradesCard: {
    marginTop: 14,
  },
  gradesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  gradesTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  countPill: {
    minWidth: 24,
    height: 22,
    borderRadius: 999,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontSize: 12,
  },
  gradesSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 12,
  },
  rowsStack: {
    gap: 12,
  },
  gradeRowCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
  },
  gradeRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 12,
  },
  gradeIndexBadge: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradeIndexText: {
    fontSize: 12,
  },
  letterPreview: {
    minWidth: 40,
    height: 30,
    paddingHorizontal: 8,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterPreviewText: {
    fontSize: 14,
  },
  gradeRowTitle: {
    fontSize: 13.5,
  },
  gradeRowSpacer: {
    flex: 1,
  },
  removeCell: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridCell: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 118,
  },
  addRowBtn: {
    marginTop: 14,
  },
  bandHint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderRadius: 13,
    padding: 13,
    marginTop: 14,
  },
  bandHintIcon: {
    marginTop: 1,
  },
  bandHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  formErrorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
  },
  bannerIcon: {
    marginTop: 1,
  },
  formError: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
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
