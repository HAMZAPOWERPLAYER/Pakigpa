import React from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { AlertTriangle, RotateCcw } from 'lucide-react-native';
import { Button } from '@/ui/components/Button';
import { colorSchemes } from '@/lib/theme';

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Top-level error boundary — a render crash shows a graceful recovery
 * screen, never a white screen. Colors follow the system color scheme so
 * the fallback never clashes with the user's active theme.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  override state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return { hasError: true, message };
  }

  override componentDidCatch(error: unknown): void {
    // Local-only log; no crash reporting SDK is integrated.
    console.error('[PakiGPA] Render error:', error);
  }

  private reset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  override render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;
    return <ErrorScreen message={this.state.message} onReset={this.reset} />;
  }
}

function ErrorScreen({ message, onReset }: { message: string; onReset: () => void }) {
  const system = useColorScheme();
  const colors = system === 'dark' ? colorSchemes.dark : colorSchemes.light;
  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <AlertTriangle size={44} color={colors.warning} />
        <Text style={[styles.title, { color: colors.textPrimary }]}>Something went wrong</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]} numberOfLines={4}>
          {message || 'An unexpected error occurred. Your data is safe on this device.'}
        </Text>
        <Button label="Try again" onPress={onReset} icon={<RotateCcw size={16} color={colors.accentOn} />} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
});
