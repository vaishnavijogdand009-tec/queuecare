import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { NeuButton, NeuCard, NeuChip, Tag } from '../../../components/neu';
import { InlineMessage } from '../../../components/states';
import { api, errorMessage } from '../../../lib/api';
import { categoryLabel, DEFAULT_REGION } from '../../../lib/config';
import { formatDistance } from '../../../lib/format';
import { getCurrentLocation, openSettings } from '../../../lib/location';
import { href } from '../../../lib/nav';
import { colors, font, space } from '../../../lib/theme';
import type { Provider } from '../../../lib/types';

const RADII = [
  { km: 2, label: '2 km' },
  { km: 5, label: '5 km' },
  { km: 10, label: '10 km' },
  { km: 25, label: '25 km' },
];

export default function NearbyMap() {
  const router = useRouter();
  const mapRef = useRef<MapView>(null);
  const [region, setRegion] = useState<Region>({ ...DEFAULT_REGION, latitudeDelta: 0.08, longitudeDelta: 0.08 });
  const [center, setCenter] = useState<{ latitude: number; longitude: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState(5);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selected, setSelected] = useState<Provider | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [canOpenSettings, setCanOpenSettings] = useState(false);
  const [searched, setSearched] = useState(false);

  const fetchNearby = async (latitude: number, longitude: number, km = radiusKm) => {
    setBusy(true);
    setMessage(null);
    try {
      const data = await api.get<Provider[]>('/providers/nearby', { lat: latitude, lng: longitude, radius: km * 1000, limit: 40 });
      setProviders(data);
      setSelected(null);
      setCenter({ latitude, longitude });
      setSearched(true);
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const useMyLocation = async () => {
    setBusy(true);
    setMessage(null);
    const loc = await getCurrentLocation();
    if (!loc.ok) {
      setBusy(false);
      setCanOpenSettings(loc.reason === 'denied' && !loc.canAskAgain);
      setMessage(
        loc.reason === 'denied'
          ? 'Location access is off. You can still search this part of the map, or search by name and area.'
          : 'Your location is unavailable right now. Move the map and search this area instead.'
      );
      return;
    }
    mapRef.current?.animateToRegion({ latitude: loc.latitude, longitude: loc.longitude, latitudeDelta: 0.06, longitudeDelta: 0.06 }, 500);
    await fetchNearby(loc.latitude, loc.longitude);
  };

  const changeRadius = (km: number) => {
    setRadiusKm(km);
    if (center) fetchNearby(center.latitude, center.longitude, km);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <StatusBar style="dark" />
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.md }}>
        <Text style={font.title}>Nearby</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: space.lg, paddingHorizontal: 4 }} style={{ marginHorizontal: -4 }}>
          {RADII.map((r) => (
            <NeuChip key={r.km} label={r.label} selected={radiusKm === r.km} onPress={() => changeRadius(r.km)} />
          ))}
        </ScrollView>
      </View>

      <View style={{ flex: 1 }}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          onRegionChangeComplete={setRegion}
          showsUserLocation
          showsMyLocationButton={false}
          accessibilityLabel="Map of nearby providers"
        >
          {providers.map((p) =>
            p.location ? (
              <Marker
                key={p.id}
                coordinate={{ latitude: p.location.latitude, longitude: p.location.longitude }}
                title={p.organisationName}
                pinColor={selected?.id === p.id ? colors.primary : undefined}
                onPress={() => setSelected(p)}
                tracksViewChanges={false}
              />
            ) : null
          )}
        </MapView>

        <View style={{ position: 'absolute', top: space.md, left: space.xl, right: space.xl, gap: space.sm }}>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <NeuButton title="My location" icon="locate" small loading={busy} onPress={useMyLocation} style={{ flex: 1 }} />
            <NeuButton title="Search this area" icon="scan-outline" small disabled={busy} onPress={() => fetchNearby(region.latitude, region.longitude)} style={{ flex: 1 }} />
          </View>
          <InlineMessage text={message} tone={message?.startsWith('Location') || message?.startsWith('Your') ? 'info' : 'error'} />
          {canOpenSettings ? <NeuButton title="Open phone settings" small onPress={openSettings} /> : null}
          {message && (message.startsWith('Location') || message.startsWith('Your')) ? (
            <NeuButton title="Search by name or area" small icon="search-outline" onPress={() => router.push(href('/(customer)/(tabs)/search'))} />
          ) : null}
        </View>

        <View style={{ position: 'absolute', left: space.xl, right: space.xl, bottom: space.xl }}>
          {selected ? (
            <NeuCard>
              <Text style={font.subheading} numberOfLines={2}>
                {selected.organisationName}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: space.sm }}>
                <Tag label={categoryLabel(selected.category)} />
                {selected.distanceMeters !== undefined ? <Tag icon="navigate-outline" label={formatDistance(selected.distanceMeters)} /> : null}
              </View>
              <Text style={[font.muted, { fontSize: 12, marginBottom: space.md }]}>Distance is in a straight line, not by road.</Text>
              <NeuButton title="View details" variant="primary" small onPress={() => router.push(href(`/(customer)/provider/${selected.id}`))} />
            </NeuCard>
          ) : searched && providers.length === 0 && !busy ? (
            <NeuCard>
              <Text style={font.subheading}>No providers in this area</Text>
              <Text style={font.muted}>Try a larger radius or move the map and search again.</Text>
            </NeuCard>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}
