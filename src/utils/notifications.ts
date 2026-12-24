import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const settings = await Notifications.getPermissionsAsync();
    if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
      return true;
    }
    const req = await Notifications.requestPermissionsAsync();
    return req.granted;
  } catch {
    return false;
  }
}

export async function sendLocalAlert(title: string, body: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const ok = await ensureNotificationPermission();
    if (!ok) return false;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null, // Immediate local notification (Expo Go safe)
    });
    return true;
  } catch {
    return false;
  }
}

export async function scheduleDateReminder(
  title: string,
  body: string,
  dateISO: string,
  daysBefore = 1
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const ok = await ensureNotificationPermission();
    if (!ok) return false;
    const [y, m, d] = dateISO.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return false;
    const fire = new Date(y, m - 1, d - daysBefore, 9, 0, 0);
    if (fire.getTime() <= Date.now()) {
      return false;
    }
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fire,
      },
    });
    return true;
  } catch {
    return false;
  }
}
