import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Button } from './Button';

export interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  size?: 'sm' | 'md' | 'lg';
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** Primary call-to-action (filled indigo). Wraps the shared `Button`. */
export function PrimaryButton({ size = 'md', ...props }: PrimaryButtonProps) {
  return <Button {...props} variant="primary" size={size} strongHaptic />;
}
