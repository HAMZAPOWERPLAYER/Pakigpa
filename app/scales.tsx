import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Pencil,
  Plus,
  Scale as ScaleIcon,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react-native';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { Card } from '@/ui/components/Card';
import { Button } from '@/ui/components/Button';
import { EmptyState } from '@/ui/components/EmptyState';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/store/AppContext';
import { BUILTIN_SCALES } from '@/lib/builtinScales';
import { scaleMaxPoints } from '@/lib/calculator';
import { hapticLight, hapticSelection, hapticWarning } from '@/lib/haptics';
import { formatScaleMax } from '@/lib/part5PlannerTrends';
import { bandSegment, formatBandRange, part5Tokens } from '@/lib/part5Ui';
import type { GradingScale, ScaleKind } from '@/types';

const KIND_LABELS: Record<ScaleKind, string> = {
  absolute: 'Absolute points',
  relative: 'Relative / curve',
  percentage: 'Percentage bands',
};

/** Grade table used for both builtin and custom scale previews. */
function GradeBandTable({ scale }: { scale: GradingScale }) {
  const theme = useTheme();
  const tokens = part5Tokens(theme);
  return (
    <View>
      <View style={styles.tableHeadRow}>
        <Text style={[styles.headGrade, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
          Grade
        </Text>
        <Text style={[styles.headPoints, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
          Points
        </Text>
        <Text style={[styles.headBand, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
          Marks band
        </Text>
      </View>
      {scale.grades.map((g) => {
        const segment = bandSegment(g.minPct, g.maxPct);
        return (
          <View
            key={g.id}
            style={[styles.gradeBlock, { borderBottomColor: theme.colors.cardBorder }]}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`Grade ${g.letter}: ${g.points.toFixed(2)} points, marks ${formatBandRange(g.minPct, g.maxPct)}`}
          >
            <View style={styles.tableRow}>
              <View style={[styles.letterBadge, { backgroundColor: theme.colors.accentSoft }]}>
                <Text style={[styles.letterText, { color: theme.colors.accent, fontFamily: theme.fonts.bold }]} numberOfLines={1}>
                  {g.letter}
                </Text>
              </View>
              <Text style={[styles.pointsCell, { color: theme.colors.textPrimary, fontFamily: theme.fonts.bold }]}>
                {g.points.toFixed(2)}
              </Text>
              <Text style={[styles.bandCell, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]} numberOfLines={2}>
                {formatBandRange(g.minPct, g.maxPct)}
              </Text>
            </View>
            <View style={[styles.bandTrack, { backgroundColor: tokens.track }]}>
              <View
                style={[
                  styles.bandFill,
                  {
                    left: `${segment.leftPct}%`,
                    width: `${segment.widthPct}%`,
                    backgroundColor: theme.colors.accent,
                  },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

interface ScaleCardProps {
  readonly scale: GradingScale;
  readonly expanded: boolean;
  readonly isActive: boolean;
  readonly activeDegreeName: string | null;
  readonly onToggle: () => void;
  readonly onApply: () => void;
  readonly onEdit?: () => void;
  readonly onDelete?: () => void;
}

function ScaleCard({
  scale,
  expanded,
  isActive,
  activeDegreeName,
  onToggle,
  onApply,
  onEdit,
  onDelete,
}: ScaleCardProps) {
  const theme = useTheme();
  const tokens = part5Tokens(theme);
  const maxPoints = scaleMaxPoints(scale);
  const isCustom = !scale.isBuiltin;

  return (
    <Card style={styles.scaleCard}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${scale.name}, ${isCustom ? 'custom' : 'built-in'} scale${isActive ? ', in use by the active program' : ''}. ${expanded ? 'Hide' : 'View'} grade table.`}
        style={({ pressed }) => [styles.scaleHeader, { opacity: pressed ? 0.85 : 1 }]}
      >
        <View style={[styles.scaleIconTile, { backgroundColor: isCustom ? theme.colors.secondarySoft : theme.colors.accentSoft }]}>
          {isCustom ? (
            <Wrench size={19} color={theme.colors.secondary} />
          ) : (
            <Building2 size={19} color={theme.colors.accent} />
          )}
        </View>
        <View style={styles.scaleHeaderInfo}>
          <Text style={[styles.scaleName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]} numberOfLines={2}>
            {scale.name}
          </Text>
          {scale.university ? (
            <Text style={[styles.scaleUni, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]} numberOfLines={2}>
              {scale.university}
            </Text>
          ) : null}
          <View style={styles.badgeRow}>
            <View style={[styles.kindBadge, { backgroundColor: tokens.surfaceMuted }]}>
              <Text style={[styles.kindBadgeText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                {isCustom ? 'Custom' : 'Built-in'}
              </Text>
            </View>
            {isActive ? (
              <View style={[styles.activeBadge, { backgroundColor: theme.colors.successSoft }]}>
                <Check size={11} color={theme.colors.success} />
                <Text style={[styles.activeText, { color: theme.colors.success, fontFamily: theme.fonts.semiBold }]}>
                  In use
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.scaleMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
            {`${KIND_LABELS[scale.kind]} · ${scale.grades.length} grades · max ${formatScaleMax(maxPoints)}`}
          </Text>
        </View>
        <View style={[styles.chevronTile, { backgroundColor: tokens.surfaceMuted }]}>
          {expanded ? (
            <ChevronUp size={18} color={theme.colors.textSecondary} />
          ) : (
            <ChevronDown size={18} color={theme.colors.textSecondary} />
          )}
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.expandedWrap}>
          <View style={[styles.tableDivider, { backgroundColor: theme.colors.cardBorder }]} />
          <GradeBandTable scale={scale} />

          {scale.note ? (
            <View style={[styles.noteBox, { backgroundColor: tokens.surfaceMuted }]}>
              <Info size={14} color={theme.colors.textSecondary} style={styles.noteIcon} />
              <Text style={[styles.scaleNote, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                {scale.note}
              </Text>
            </View>
          ) : null}

          {activeDegreeName !== null && !isActive ? (
            <Button
              label={`Apply to ${activeDegreeName}`}
              variant="secondary"
              size="lg"
              onPress={onApply}
              icon={<Check size={16} color={theme.colors.accent} />}
              accessibilityLabel={`Apply ${scale.name} to the active program ${activeDegreeName}`}
              style={styles.applyBtn}
            />
          ) : null}

          {isCustom ? (
            <View style={styles.customActions}>
              <Button
                label="Edit table"
                variant="secondary"
                onPress={() => onEdit?.()}
                icon={<Pencil size={15} color={theme.colors.accent} />}
                style={styles.customActionBtn}
              />
              <Button
                label="Delete"
                variant="danger"
                onPress={() => onDelete?.()}
                icon={<Trash2 size={15} color={theme.colors.danger} />}
                style={styles.customActionBtn}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

/** Builtin + custom grading scales with full tables and management. */
export default function ScalesScreen() {
  const theme = useTheme();
  const tokens = part5Tokens(theme);
  const router = useRouter();
  const app = useApp();
  const [expanded, setExpanded] = useState<string | null>(null);

  const toggle = useCallback((id: string) => {
    hapticLight();
    setExpanded((prev) => (prev === id ? null : id));
  }, []);

  const activeScaleId = app.activeDegree?.scaleId ?? null;
  const activeDegreeName = app.activeDegree?.name ?? null;

  const applyToActive = useCallback(
    (scale: GradingScale) => {
      if (!app.activeDegree) return;
      const degreeId = app.activeDegree.id;
      hapticSelection();
      void (async () => {
        const result = await app.setDegreeScale(degreeId, scale.id);
        if (!result.success) {
          Alert.alert('Could not apply scale', result.error.message);
        }
      })();
    },
    [app],
  );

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
        <Card style={styles.introCard}>
          <View style={styles.introRow}>
            <View style={[styles.introIcon, { backgroundColor: theme.colors.accentSoft }]}>
              <ShieldCheck size={20} color={theme.colors.accent} />
            </View>
            <Text style={[styles.infoText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
              The scale decides how letter grades and percentage marks map to grade points. Apply a scale to a program and every GPA number updates instantly — your saved grades never change.
            </Text>
          </View>
        </Card>

        <Card style={[styles.activeCard, { borderColor: tokens.borderStrong }]}>
          <View style={styles.activeRow}>
            <View style={[styles.activeIcon, { backgroundColor: theme.colors.successSoft }]}>
              <ScaleIcon size={18} color={theme.colors.success} />
            </View>
            <View style={styles.activeInfo}>
              <Text style={[styles.activeLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                {app.activeDegree ? `Active for ${app.activeDegree.name}` : 'No active program'}
              </Text>
              <Text style={[styles.activeName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]} numberOfLines={2}>
                {app.activeScale.name}
              </Text>
              <Text style={[styles.activeMeta, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
                {`${app.activeScale.grades.length} grades · maximum ${formatScaleMax(scaleMaxPoints(app.activeScale))} points`}
              </Text>
            </View>
          </View>
          {!app.activeDegree ? (
            <Button
              label="Manage programs"
              variant="secondary"
              size="lg"
              onPress={() => {
                hapticLight();
                router.push('/degrees');
              }}
              icon={<Building2 size={16} color={theme.colors.accent} />}
              style={styles.activeCta}
            />
          ) : null}
        </Card>

        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            University scales
          </Text>
          <View style={[styles.countPill, { backgroundColor: tokens.surfaceMuted }]}>
            <Text style={[styles.countPillText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
              {builtinCards.length}
            </Text>
          </View>
        </View>
        {builtinCards.map((s) => (
          <ScaleCard
            key={s.id}
            scale={s}
            expanded={expanded === s.id}
            isActive={activeScaleId === s.id}
            activeDegreeName={activeDegreeName}
            onToggle={() => toggle(s.id)}
            onApply={() => applyToActive(s)}
          />
        ))}

        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
            My custom scales
          </Text>
          <View style={[styles.countPill, { backgroundColor: tokens.surfaceMuted }]}>
            <Text style={[styles.countPillText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.semiBold }]}>
              {app.customScales.length}
            </Text>
          </View>
        </View>

        {app.customScales.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Wrench size={30} color={theme.colors.accent} />}
              title="No custom scales yet"
              message="Your university uses a nonstandard table? Build it once — letters, points and mark bands — and reuse it across every program."
              action={
                <Button
                  label="Build a custom scale"
                  size="lg"
                  onPress={() => {
                    hapticLight();
                    router.push('/scale-builder');
                  }}
                  icon={<Plus size={16} color={theme.colors.accentOn} />}
                />
              }
            />
          </Card>
        ) : (
          app.customScales.map((s) => (
            <ScaleCard
              key={s.id}
              scale={s}
              expanded={expanded === s.id}
              isActive={activeScaleId === s.id}
              activeDegreeName={activeDegreeName}
              onToggle={() => toggle(s.id)}
              onApply={() => applyToActive(s)}
              onEdit={() => {
                hapticLight();
                router.push(`/scale-builder?id=${s.id}`);
              }}
              onDelete={() => onDeleteCustom(s)}
            />
          ))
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
            icon={<Plus size={17} color={theme.colors.accent} />}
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
    paddingTop: 4,
    paddingBottom: 36,
  },
  introCard: {
    marginBottom: 12,
  },
  introRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  introIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
  },
  activeCard: {
    marginBottom: 4,
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  activeIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeInfo: {
    flex: 1,
    minWidth: 0,
  },
  activeLabel: {
    fontSize: 11.5,
  },
  activeName: {
    fontSize: 16,
    lineHeight: 22,
    marginTop: 1,
  },
  activeMeta: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  activeCta: {
    marginTop: 14,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 23,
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
  scaleCard: {
    marginBottom: 12,
    padding: 16,
  },
  scaleHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  scaleIconTile: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleHeaderInfo: {
    flex: 1,
    minWidth: 0,
  },
  scaleName: {
    fontSize: 15.5,
    lineHeight: 21,
  },
  scaleUni: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  kindBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  kindBadgeText: {
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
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
    fontSize: 10.5,
  },
  scaleMeta: {
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 7,
    fontVariant: ['tabular-nums'],
  },
  chevronTile: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedWrap: {
    marginTop: 4,
  },
  tableDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  tableHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
  },
  headGrade: {
    width: 52,
    fontSize: 11.5,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headPoints: {
    width: 62,
    fontSize: 11.5,
    textAlign: 'right',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headBand: {
    flex: 1,
    fontSize: 11.5,
    textAlign: 'right',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  gradeBlock: {
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  letterBadge: {
    width: 44,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  letterText: {
    fontSize: 14,
  },
  pointsCell: {
    width: 62,
    fontSize: 14,
    textAlign: 'right',
    paddingRight: 0,
    fontVariant: ['tabular-nums'],
  },
  bandCell: {
    flex: 1,
    fontSize: 12.5,
    textAlign: 'right',
    paddingLeft: 8,
    fontVariant: ['tabular-nums'],
  },
  bandTrack: {
    height: 5,
    borderRadius: 999,
    marginTop: 8,
    overflow: 'hidden',
  },
  bandFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 999,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  noteIcon: {
    marginTop: 1,
  },
  scaleNote: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 17,
  },
  applyBtn: {
    marginTop: 14,
  },
  customActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  customActionBtn: {
    flex: 1,
  },
  buildBtn: {
    marginTop: 10,
  },
});
