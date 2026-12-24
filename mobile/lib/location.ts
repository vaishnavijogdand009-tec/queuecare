import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

export type LocationResult =
  | { ok: true; latitude: number; longitude: number }
  | { ok: false; reason: 'denied' | 'unavailable'; canAskAgain: boolean };

// Foreground permission only, requested at the moment the person asks for nearby results.
// No background tracking, and coordinates are not stored by the app.
export async function getCurrentLocation(): Promise<LocationResult> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) return { ok: false, reason: 'denied', canAskAgain: perm.canAskAgain };
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { ok: true, latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  } catch {
    return { ok: false, reason: 'unavailable', canAskAgain: true };
  }
}

export const openSettings = () => Linking.openSettings();

// Opens Google Maps (app or browser) with the destination. Returns false if nothing could open it.
export async function openDirections(latitude: number, longitude: number, label?: string): Promise<boolean> {
  const destination = `${latitude},${longitude}`;
  const web = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
  const native = Platform.select({
    ios: `comgooglemaps://?daddr=${destination}&directionsmode=driving`,
    android: `google.navigation:q=${destination}`,
  });
  try {
    if (native && (await Linking.canOpenURL(native))) {
      await Linking.openURL(native);
      return true;
    }
    await Linking.openURL(web);
    return true;
  } catch {
    try {
      await Linking.openURL(web);
      return true;
    } catch {
      return false;
    }
  }
}

export const callNumber = (phone: string) => Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => undefined);
