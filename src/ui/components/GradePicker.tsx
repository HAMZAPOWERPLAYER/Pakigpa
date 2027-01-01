import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown, X } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { MIN_TOUCH_TARGET } from '@/lib/theme';
import type { GradingScale } from '@/types';
import { findGradeByLetter, normalizeLetter } from '@/lib/calculator';
import { hapticSelection } from '@/lib/haptics';
import { ModalSheet } from './ModalSheet';

interface GradePickerProps {
  scale: GradingScale;
  value: string | null;
  onChange: (letter: string | null) => void;
  error?: string | null;
  label?: string;
}

/** Grade selector: tappable field opening a sheet of the active scale's grades. */
export function GradePicker({ scale, value, onChange, error, label = 'Grade' }: GradePickerProps) {
  const theme = useTheme();
  const [open, setOpen] = React.useState(false);
  const hasError = typeof error === 'string' && error.length > 0;

  const selected = value ? findGradeByLetter(scale, value) : null;
  const display = selected ? `${selected.letter} · ${selected.points.toFixed(2)}` : 'Select grade';

  return (
    <View>
      <Text
        style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
      >
        {label}
      </Text>
      <Pressable
        onPress={() => {
          hapticSelection();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}, selected: ${display}. Tap to change.`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.field,
          {
            backgroundColor: theme.colors.inputBg,
            borderColor: hasError ? theme.colors.danger : theme.colors.borderStrong,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.value,
            {
              color: selected ? theme.colors.textPrimary : theme.colors.textSecondary,
              fontFamily: selected ? theme.fonts.semiBold : theme.fonts.regular,
            },
          ]}
          numberOfLines={1}
        >
          {display}
        </Text>
        <ChevronDown size={18} color={theme.colors.textSecondary} />
      </Pressable>
      {hasError ? (
        <Text
          style={[styles.error, { color: theme.colors.danger, fontFamily: theme.fonts.medium }]}
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : null}

      <ModalSheet visible={open} onClose={() => setOpen(false)} accessibilityLabel="Choose a grade">
        <View style={styles.sheetHeaderRow}>
          <View style={styles.sheetHeaderText}>
            <Text
              style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}
              accessibilityRole="header"
            >
              Choose a grade
            </Text>
            <Text
              style={[styles.sheetSubtitle, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            >
              {scale.name}
              {scale.university ? ` · ${scale.university}` : ''}
            </Text>
          </View>
          {value ? (
            <Pressable
              onPress={() => {
                hapticSelection();
                onChange(null);
                setOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Clear grade — mark course as in progress"
              hitSlop={10}
              style={[styles.clearBtn, { backgroundColor: theme.colors.surfaceMuted }]}
            >
              <X size={14} color={theme.colors.textSecondary} />
              <Text style={[styles.clearText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                Clear
              </Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.grid}>
          {scale.grades.map((g) => {
            const isSelected = value !== null && normalizeLetter(value) === normalizeLetter(g.letter);
            return (
              <Pressable
                key={g.id}
                onPress={() => {
                  hapticSelection();
                  onChange(g.letter);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Grade ${g.letter}, ${g.points} points${isSelected ? ', selected' : ''}`}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.gradeCell,
                  {
                    backgroundColor: isSelected ? theme.colors.accentSoft : theme.colors.inputBg,
                    borderColor: isSelected ? theme.colors.accent : theme.colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.gradeLetter,
                    { color: isSelected ? theme.colors.accent : theme.colors.textPrimary, fontFamily: theme.fonts.bold },
                  ]}
                >
                  {g.letter}
                </Text>
                <Text
                  style={[styles.gradePoints, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}
                >
                  {g.points.toFixed(2)}
                </Text>
                {isSelected ? <Check size={14} color={theme.colors.accent} style={styles.check} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 6,
  },
  field: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  value: {
    fontSize: 15,
    flexShrink: 1,
  },
  error: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  sheetTitle: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 2,
  },
  sheetSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  sheetHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 36,
  },
  clearText: {
    fontSize: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gradeCell: {
    width: '31%',
    flexGrow: 1,
    minHeight: MIN_TOUCH_TARGET + 4,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradeLetter: {
    fontSize: 16,
    lineHeight: 21,
  },
  gradePoints: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  check: {
    marginTop: 2,
  },
});
