import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api } from './api';

// While the app is open, screens already update live over the socket, so no banner or sound is
// shown for a push that arrives in the foreground. Pushes received in the background or when the
// app is closed are shown by the operating system as usual.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let registeredToken: string | null = null;

export type PushSetupResult =
  | { ok: true; token: string }
  | { ok: false; reason: 'not-a-device' | 'permission-denied' | 'no-project-id' | 'failed' };

// Asks for permission, gets this phone's Expo push token and saves it on the server.
// Never throws: failing to set up push must not stop the person from using the app.
export async function registerForPush(): Promise<PushSetupResult> {
  try {
    // Simulators and emulators cannot receive remote push notifications.
    if (!Device.isDevice) return { ok: false, reason: 'not-a-device' };

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'QueueCare',
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return { ok: false, reason: 'permission-denied' };

    // A push token needs the Expo (EAS) project ID. See README, "Push notifications setup".
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      console.warn('Push notifications are off: EAS_PROJECT_ID is not set.');
      return { ok: false, reason: 'no-project-id' };
    }

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.post('/me/push-token', { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' });
    registeredToken = token;
    return { ok: true, token };
  } catch (e) {
    console.warn('Push notification setup failed:', e);
    return { ok: false, reason: 'failed' };
  }
}

// Called when signing out, so the next person to use this phone does not receive the previous
// person's notifications. Best effort: the server also moves a token to whoever signs in next.
export async function unregisterPush(): Promise<void> {
  const token = registeredToken;
  if (!token) return;
  registeredToken = null;
  try {
    await api.post('/me/push-token/unregister', { token });
  } catch {
    // Offline or session already expired. Nothing more to do.
  }
}
