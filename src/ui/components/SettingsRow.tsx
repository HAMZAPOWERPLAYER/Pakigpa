import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { hapticLight } from '@/lib/haptics';

interface SettingsRowProps {
  label: string;
  icon?: React.ReactNode;
  onPress: () => void;
  danger?: boolean;
  sublabel?: string;
  testID?: string;
}

/** Settings list row with icon, label and chevron. 44pt+ touch target. */
export function SettingsRow({ label, icon, onPress, danger = false, sublabel, testID }: SettingsRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => {
        hapticLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={sublabel ? `${label}. ${sublabel}` : label}
      testID={testID}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      {icon ? (
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: danger ? theme.colors.dangerSoft : theme.colors.accentSoft },
          ]}
        >
          {icon}
        </View>
      ) : null}
      <View style={styles.labels}>
        <Text
          style={[
            styles.label,
            {
              color: danger ? theme.colors.danger : theme.colors.textPrimary,
              fontFamily: theme.fonts.medium,
            },
          ]}
          numberOfLines={2}
        >
          {label}
        </Text>
        {sublabel ? (
          <Text
            style={[styles.sublabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
            numberOfLines={2}
          >
            {sublabel}
          </Text>
        ) : null}
      </View>
      <ChevronRight size={18} color={theme.colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingVertical: 8,
    borderRadius: 12,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  labels: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  label: {
    fontSize: 15,
    lineHeight: 21,
  },
  sublabel: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
});
