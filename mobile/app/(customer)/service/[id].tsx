import React from 'react';
import { Image, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../../components/Screen';
import { Async } from '../../../components/states';
import { NeuButton, NeuCard, NeuView, Tag } from '../../../components/neu';
import { api } from '../../../lib/api';
import { describeAvailability, formatDuration, formatMoney } from '../../../lib/format';
import { useApi } from '../../../lib/hooks';
import { href } from '../../../lib/nav';
import { colors, font, radius, space } from '../../../lib/theme';
import type { Provider, Service } from '../../../lib/types';

function Row({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Ionicons name={icon} size={20} color={colors.textMuted} />
      <View style={{ flex: 1 }}>
        <Text style={font.label}>{label}</Text>
        <Text style={font.body}>{value}</Text>
      </View>
    </View>
  );
}

export default function ServiceDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const state = useApi(() => api.get<{ service: Service; provider: Provider }>(`/services/${id}`), [id]);
  const service = state.data?.service;
  const provider = state.data?.provider;

  return (
    <Screen title={service?.name ?? 'Service'} subtitle={provider?.organisationName} back refreshing={state.refreshing} onRefresh={state.refresh}>
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        {service && provider ? (
          <>
            <NeuView variant="inset" depth={5} radius={radius.lg} style={{ height: 190, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
              {service.imageUrl ? (
                <Image source={{ uri: service.imageUrl }} style={{ width: '100%', height: 190 }} resizeMode="cover" accessibilityLabel={`${service.name} image`} />
              ) : (
                <Ionicons name="image-outline" size={48} color={colors.disabled} />
              )}
            </NeuView>
            {service.description ? <Text style={[font.body, { marginTop: space.lg }]}>{service.description}</Text> : null}

            <NeuCard style={{ marginTop: space.xl, gap: space.lg }}>
              <Row icon="cash-outline" label="Fee" value={formatMoney(service.fee)} />
              <Row icon="time-outline" label="Typical duration" value={formatDuration(service.estimatedDurationMinutes)} />
              <Row icon="calendar-outline" label="Available" value={describeAvailability(service.availability)} />
            </NeuCard>

            <View style={{ flexDirection: 'row', gap: 6, marginTop: space.lg }}>
              {service.supportsTokens ? <Tag icon="ticket-outline" label="Tokens" /> : null}
              {service.supportsAppointments ? <Tag icon="calendar-outline" label="Appointments" /> : null}
            </View>

            <View style={{ gap: space.lg, marginTop: space.xxl }}>
              {service.supportsTokens ? (
                <NeuButton title="Get a token" icon="ticket" variant="primary" onPress={() => router.push(href(`/(customer)/book-token?serviceId=${service.id}`))} />
              ) : null}
              {service.supportsAppointments ? (
                <NeuButton title="Book an appointment" icon="calendar" onPress={() => router.push(href(`/(customer)/book-appointment?serviceId=${service.id}`))} />
              ) : null}
              {!service.supportsTokens && !service.supportsAppointments ? (
                <Text style={[font.muted, { textAlign: 'center' }]}>This service does not take online bookings. Visit the provider directly.</Text>
              ) : null}
            </View>
          </>
        ) : null}
      </Async>
    </Screen>
  );
}
