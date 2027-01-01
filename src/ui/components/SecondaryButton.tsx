import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Button } from './Button';

export interface SecondaryButtonProps {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  size?: 'sm' | 'md' | 'lg';
  /** `danger` renders the soft-danger treatment for destructive actions. */
  tone?: 'default' | 'danger';
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** Secondary action: outlined surface (or soft-danger for destructive tone). */
export function SecondaryButton({ size = 'md', tone = 'default', ...props }: SecondaryButtonProps) {
  return (
    <Button
      {...props}
      variant={tone === 'danger' ? 'danger' : 'outline'}
      size={size}
      strongHaptic={false}
    />
  );
}
