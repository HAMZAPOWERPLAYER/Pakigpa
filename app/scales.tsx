import React, { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Building2, Check, ChevronDown, ChevronUp, ShieldCheck, Trash2, Wrench } from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card, SectionTitle } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { EmptyState } from '@/ui/components/EmptyState';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { BUILTIN_SCALES } from '@/lib/builtinScales';
import { hapticLight, hapticWarning } from '@/lib/haptics';
import type { GradingScale } from '@/types';

function formatBand(minPct: number | null, maxPct: number | null): string {
  if (minPct === null && maxPct === null) return '—';
  if (minPct === null) return `≤ ${trim(maxPct)}%`;
  if (maxPct === null) return `≥ ${trim(minPct)}%`;
  return `${trim(minPct)}–${trim(maxPct)}%`;
}

function trim(n: number | null): string {
  if (n === null) return '?';
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

/** Grade table used for both builtin and custom scale previews. */
function GradeTable({ scale }: { scale: GradingScale }) {
  const theme = useTheme();
  return (
    <View>
      <View style={styles.tableHeadRow}>
        <Text style={[styles.tableHeadCell, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>Grade</Text>
        <Text style={[styles.tableHeadCellRight, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>Points</Text>
        <Text style={[styles.tableHeadCellRight, { color: theme.colors.accent, fontFamily: theme.fonts.semiBold }]}>Marks</Text>
      </View>
      {scale.grades.map((g) => (
        <View key={g.id} style={styles.tableRow}>
          <Text style={[styles.tableCell, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>{g.letter}</Text>
          <Text style={[styles.tableCellRight, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
            {g.points.toFixed(2)}
          </Text>
          <Text style={[styles.tableCellRight, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
            {formatBand(g.minPct, g.maxPct)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Builtin + custom grading scales with full tables and management. */
export default function ScalesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const app = useApp();
  const [expanded, setExpanded] = useState<string | null>(null);

  const toggle = useCallback((id: string) => {
    hapticLight();
    setExpanded((prev) => (prev === id ? null : id));
  }, []);

  const activeScaleId = app.activeDegree?.scaleId;

  const onDeleteCustom = useCallback(
    (scale: GradingScale) => {
      hapticWarning();
      Alert.alert(
        'Delete custom scale?',
        `“${scale.name}” will be permanently removed. If any program uses it, switch that program to another scale first.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                const result = await app.removeCustomScale(scale.id);
                if (!result.success) {
                  Alert.alert('Could not delete scale', result.error.message);
                }
              })();
            },
          },
        ],
      );
    },
    [app],
  );

  const builtinCards = useMemo(() => BUILTIN_SCALES, []);

  return (
    <Screen>
      <Header title="Grading Scales" subtitle="University tables & custom builder" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card>
          <View style={styles.infoRow}>
            <ShieldCheck size={18} color={theme.colors.accent} />
            <Text style={[styles.infoText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              The scale decides how letter grades and marks map to grade points. Change it per program in
              Programs & Degrees — every GPA number updates instantly.
            </Text>
          </View>
        </Card>

        <SectionTitle title="University scales" />
        {builtinCards.map((s) => {
          const open = expanded === s.id;
          const isActive = activeScaleId === s.id;
          return (
            <Card key={s.id} style={styles.scaleCard}>
              <View style={styles.scaleHeader}>
                <View style={styles.scaleHeaderInfo}>
                  <View style={styles.scaleNameRow}>
                    <Building2 size={16} color={theme.colors.accent} />
                    <Text style={[styles.scaleName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                      {s.name}
                    </Text>
                    {isActive ? (
                      <View style={[styles.activeBadge, { backgroundColor: theme.colors.successSoft }]}>
                        <Check size={11} color={theme.colors.success} />
                        <Text style={[styles.activeText, { color: theme.colors.success, fontFamily: theme.fonts.medium }]}>In use</Text>
                      </View>
                    ) : null}
                  </View>
                  {s.university ? (
                    <Text style={[styles.scaleUni, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>{s.university}</Text>
                  ) : null}
                </View>
                <View style={styles.expandBtnWrapper}>
                  <Button
                    label={open ? 'Hide' : 'View'}
                    variant="ghost"
                    strongHaptic={false}
                    onPress={() => toggle(s.id)}
                    icon={open ? <ChevronUp size={15} color={theme.colors.textPrimary} /> : <ChevronDown size={15} color={theme.colors.textPrimary} />}
                  />
                </View>
              </View>
              {open ? (
                <View style={styles.tableWrap}>
                  <GradeTable scale={s} />
                  {s.note ? (
                    <Text style={[styles.scaleNote, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                      {s.note}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </Card>
          );
        })}

        <SectionTitle title="My custom scales" />
        {app.customScales.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Wrench size={30} color={theme.colors.accent} />}
              title="No custom scales yet"
              message="Your university uses a nonstandard table? Build it once — letters, points and marks bands — and reuse it everywhere."
              action={
                <Button
                  label="Build a custom scale"
                  onPress={() => {
                    hapticLight();
                    router.push('/scale-builder');
                  }}
                  icon={<Wrench size={16} color={theme.colors.accentOn} />}
                />
              }
            />
          </Card>
        ) : (
          app.customScales.map((s) => {
            const open = expanded === s.id;
            const isActive = activeScaleId === s.id;
            return (
              <Card key={s.id} style={styles.scaleCard}>
                <View style={styles.scaleHeader}>
                  <View style={styles.scaleHeaderInfo}>
                    <View style={styles.scaleNameRow}>
                      <Wrench size={16} color={theme.colors.secondary} />
                      <Text style={[styles.scaleName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
                        {s.name}
                      </Text>
                      {isActive ? (
                        <View style={[styles.activeBadge, { backgroundColor: theme.colors.successSoft }]}>
                          <Check size={11} color={theme.colors.success} />
                          <Text style={[styles.activeText, { color: theme.colors.success, fontFamily: theme.fonts.medium }]}>In use</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.scaleUni, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                      {s.kind === 'relative' ? 'Relative / curve' : s.kind === 'percentage' ? 'Percentage bands' : 'Absolute'} · {s.grades.length} grades
                    </Text>
                  </View>
                  <View style={styles.expandBtnWrapper}>
                    <Button
                      label={open ? 'Hide' : 'View'}
                      variant="ghost"
                      strongHaptic={false}
                      onPress={() => toggle(s.id)}
                      icon={open ? <ChevronUp size={15} color={theme.colors.textPrimary} /> : <ChevronDown size={15} color={theme.colors.textPrimary} />}
                    />
                  </View>
                </View>
                {open ? (
                  <View style={styles.tableWrap}>
                    <GradeTable scale={s} />
                    <View style={styles.customActions}>
                      <Button
                        label="Edit"
                        variant="secondary"
                        onPress={() => {
                          hapticLight();
                          router.push(`/scale-builder?id=${s.id}`);
                        }}
                      />
                      <Button
                        label="Delete"
                        variant="danger"
                        onPress={() => onDeleteCustom(s)}
                        icon={<Trash2 size={15} color={theme.colors.danger} />}
                      />
                    </View>
                  </View>
                ) : null}
              </Card>
            );
          })
        )}

        {app.customScales.length > 0 ? (
          <Button
            label="Build another custom scale"
            variant="secondary"
            size="lg"
            onPress={() => {
              hapticLight();
              router.push('/scale-builder');
            }}
            icon={<Wrench size={17} color={theme.colors.accent} />}
            style={styles.buildBtn}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  scaleCard: {
    marginBottom: 10,
  },
  scaleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scaleHeaderInfo: {
    flex: 1,
  },
  scaleNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scaleName: {
    fontSize: 15,
    flexShrink: 1,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  activeText: {
    fontSize: 10,
  },
  scaleUni: {
    fontSize: 12,
    marginTop: 2,
  },
  expandBtnWrapper: {
    marginLeft: 8,
  },
  tableWrap: {
    marginTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  tableHeadRow: {
    flexDirection: 'row',
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  tableHeadCell: {
    flex: 1,
    fontSize: 12,
  },
  tableHeadCellRight: {
    flex: 1,
    fontSize: 12,
    textAlign: 'right',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableCell: {
    flex: 1,
    fontSize: 13,
  },
  tableCellRight: {
    flex: 1,
    fontSize: 13,
    textAlign: 'right',
  },
  scaleNote: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 10,
  },
  customActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    justifyContent: 'flex-end',
  },
  buildBtn: {
    marginTop: 8,
  },
});
