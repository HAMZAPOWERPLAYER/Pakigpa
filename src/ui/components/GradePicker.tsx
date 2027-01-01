import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown, X } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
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
      <Text style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
        {label}
      </Text>
      <Pressable
        onPress={() => {
          hapticSelection();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}, selected: ${display}. Tap to change.`}
        style={[
          styles.field,
          {
            backgroundColor: theme.colors.inputBg,
            borderColor: hasError ? theme.colors.danger : theme.colors.cardBorder,
          },
        ]}
      >
        <Text
          style={[
            styles.value,
            {
              color: selected ? theme.colors.textPrimary : theme.colors.textTertiary,
              fontFamily: selected ? theme.fonts.semiBold : theme.fonts.regular,
            },
          ]}
        >
          {display}
        </Text>
        <ChevronDown size={18} color={theme.colors.textTertiary} />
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
          <View>
            <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.semiBold }]}>
              Choose a grade
            </Text>
            <Text style={[styles.sheetSubtitle, { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular }]}>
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
              style={[styles.clearBtn, { backgroundColor: theme.colors.inputBg }]}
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
                style={[
                  styles.gradeCell,
                  {
                    backgroundColor: isSelected ? theme.colors.accentSoft : theme.colors.inputBg,
                    borderColor: isSelected ? theme.colors.accent : theme.colors.cardBorder,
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
                <Text style={[styles.gradePoints, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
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
  },
  value: {
    fontSize: 15,
  },
  error: {
    fontSize: 12,
    marginTop: 6,
  },
  sheetTitle: {
    fontSize: 18,
    marginBottom: 2,
  },
  sheetSubtitle: {
    fontSize: 12,
    marginBottom: 0,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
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
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  gradeLetter: {
    fontSize: 16,
  },
  gradePoints: {
    fontSize: 12,
    marginTop: 2,
  },
  check: {
    marginTop: 2,
  },
});
