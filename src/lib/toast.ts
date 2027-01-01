import { Platform, ToastAndroid, Alert } from 'react-native';

/**
 * Success/snackbar feedback. Android uses the native toast; iOS has no
 * system toast, so we fall back to a lightweight alert (no extra deps).
 */
export function showSavedToast(message: string): void {
  if (Platform.OS === 'android' && ToastAndroid) {
    ToastAndroid.show(message, ToastAndroid.SHORT);
    return;
  }
  Alert.alert('', message);
}
