import React from 'react';
import { Alert, Image, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../../components/Screen';
import { AddressLine, ServiceCard, Thumb } from '../../../components/cards';
import { Async, EmptyState } from '../../../components/states';
import { NeuButton, NeuCard, NeuView, SectionTitle, Tag } from '../../../components/neu';
import { api } from '../../../lib/api';
import { categoryLabel } from '../../../lib/config';
import { useApi } from '../../../lib/hooks';
import { callNumber, openDirections } from '../../../lib/location';
import { href } from '../../../lib/nav';
import { colors, font, radius, space } from '../../../lib/theme';
import type { Provider, Service } from '../../../lib/types';

export default function ProviderDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const state = useApi(async () => {
    const [provider, services] = await Promise.all([api.get<Provider>(`/providers/${id}`), api.get<Service[]>(`/providers/${id}/services`)]);
    return { provider, services };
  }, [id]);

  const provider = state.data?.provider;

  const directions = async () => {
    if (!provider?.location) return;
    const ok = await openDirections(provider.location.latitude, provider.location.longitude, provider.organisationName);
    if (!ok) Alert.alert('Maps unavailable', 'We could not open a maps app on this phone. The address is shown on this screen.');
  };

  return (
    <Screen title={provider?.organisationName ?? 'Provider'} back refreshing={state.refreshing} onRefresh={state.refresh}>
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        {provider ? (
          <>
            <NeuView variant="inset" depth={5} radius={radius.lg} style={{ height: 190, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
              {provider.profileImageUrl ? (
                <Image source={{ uri: provider.profileImageUrl }} style={{ width: '100%', height: 190 }} resizeMode="cover" accessibilityLabel={`${provider.organisationName} photo`} />
              ) : (
                <Ionicons name="business-outline" size={56} color={colors.disabled} />
              )}
            </NeuView>

            <View style={{ flexDirection: 'row', gap: 6, marginTop: space.lg }}>
              <Tag label={categoryLabel(provider.category)} />
            </View>
            {provider.description ? <Text style={[font.body, { marginTop: space.md }]}>{provider.description}</Text> : null}

            <NeuCard style={{ marginTop: space.xl, gap: space.md }}>
              <AddressLine provider={provider} />
              {provider.phone ? (
                <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                  <Ionicons name="call-outline" size={18} color={colors.textMuted} />
                  <Text style={[font.body, { flex: 1 }]}>{provider.phone}</Text>
                  <NeuButton title="Call" small onPress={() => callNumber(provider.phone as string)} />
                </View>
              ) : null}
            </NeuCard>

            {provider.location ? (
              <>
                <SectionTitle title="Location" />
                <NeuView variant="inset" depth={4} radius={radius.lg} style={{ height: 170, overflow: 'hidden' }}>
                  <MapView
                    style={{ flex: 1 }}
                    pointerEvents="none"
                    scrollEnabled={false}
                    zoomEnabled={false}
                    initialRegion={{ latitude: provider.location.latitude, longitude: provider.location.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
                  >
                    <Marker coordinate={{ latitude: provider.location.latitude, longitude: provider.location.longitude }} />
                  </MapView>
                </NeuView>
                <View style={{ height: space.lg }} />
                <NeuButton title="Get directions" icon="navigate" variant="primary" onPress={directions} />
              </>
            ) : null}

            <SectionTitle title="Services" />
            {state.data && state.data.services.length > 0 ? (
              state.data.services.map((s) => <ServiceCard key={s.id} service={s} onPress={() => router.push(href(`/(customer)/service/${s.id}`))} />)
            ) : (
              <EmptyState icon="list-outline" title="No services listed yet" message="This provider has not published any services." />
            )}
          </>
        ) : null}
      </Async>
    </Screen>
  );
}
