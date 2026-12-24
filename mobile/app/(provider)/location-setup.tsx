import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import MapView, { MapPressEvent, Marker, MarkerDragStartEndEvent } from 'react-native-maps';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { InlineMessage } from '../../components/states';
import { NeuButton, NeuView } from '../../components/neu';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { DEFAULT_REGION } from '../../lib/config';
import { getCurrentLocation, openSettings } from '../../lib/location';
import { href } from '../../lib/nav';
import { font, radius, space } from '../../lib/theme';
import type { Provider } from '../../lib/types';

export default function LocationSetup() {
  const { provider, setProvider } = useAuth();
  const router = useRouter();
  const mapRef = useRef<MapView>(null);
  const initial = provider?.location ?? { latitude: DEFAULT_REGION.latitude, longitude: DEFAULT_REGION.longitude };
  const [point, setPoint] = useState<{ latitude: number; longitude: number } | null>(provider?.location ?? null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needSettings, setNeedSettings] = useState(false);

  const useCurrent = async () => {
    setLocating(true);
    setError(null);
    const loc = await getCurrentLocation();
    setLocating(false);
    if (!loc.ok) {
      setNeedSettings(loc.reason === 'denied' && !loc.canAskAgain);
      setError(loc.reason === 'denied' ? 'Location access is off. Tap the map to place the pin instead.' : 'Your location is unavailable. Tap the map to place the pin instead.');
      return;
    }
    setPoint({ latitude: loc.latitude, longitude: loc.longitude });
    mapRef.current?.animateToRegion({ latitude: loc.latitude, longitude: loc.longitude, latitudeDelta: 0.005, longitudeDelta: 0.005 }, 400);
  };

  const save = async () => {
    if (!provider || !point) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.patch<Provider>(`/providers/${provider.id}/location`, { longitude: point.longitude, latitude: point.latitude });
      setProvider(updated);
      router.replace(href('/(provider)/(tabs)/dashboard'));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Set your location" subtitle="Tap the map or drag the pin to your exact entrance." back={!!provider?.location}>
      <NeuView variant="inset" depth={4} radius={radius.lg} style={{ height: 340, overflow: 'hidden' }}>
        <MapView
          ref={mapRef}
          style={{ flex: 1 }}
          initialRegion={{ ...initial, latitudeDelta: provider?.location ? 0.005 : 0.05, longitudeDelta: provider?.location ? 0.005 : 0.05 }}
          onPress={(e: MapPressEvent) => setPoint(e.nativeEvent.coordinate)}
        >
          {point ? <Marker coordinate={point} draggable onDragEnd={(e: MarkerDragStartEndEvent) => setPoint(e.nativeEvent.coordinate)} /> : null}
        </MapView>
      </NeuView>
      <Text style={[font.muted, { marginVertical: space.lg }]}>
        {point ? `Selected: ${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}` : 'No point selected yet.'}
      </Text>
      <InlineMessage text={error} />
      <View style={{ gap: space.lg }}>
        <NeuButton title="Use my current location" icon="locate" loading={locating} onPress={useCurrent} />
        {needSettings ? <NeuButton title="Open phone settings" small onPress={openSettings} /> : null}
        <NeuButton title="Save location" variant="primary" disabled={!point} loading={busy} onPress={save} />
      </View>
    </Screen>
  );
}
