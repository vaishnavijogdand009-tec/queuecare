import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Screen } from '../../../components/Screen';
import { ProviderGate } from '../../../components/provider';
import { Async, EmptyState, InlineMessage } from '../../../components/states';
import { NeuButton, NeuCard, NeuChip, NeuView, StatusBadge } from '../../../components/neu';
import { api, errorMessage } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { useSocketEvent, useSocketReconnect } from '../../../lib/socket';
import { colors, font, radius, space } from '../../../lib/theme';
import type { Service, Token, TokenStatus } from '../../../lib/types';

const ACTIONS: Record<string, { label: string; status: TokenStatus; danger?: boolean }[]> = {
  Waiting: [
    { label: 'No-show', status: 'No-show', danger: true },
    { label: 'Cancel', status: 'Cancelled', danger: true },
  ],
  Called: [
    { label: 'Start serving', status: 'Serving' },
    { label: 'No-show', status: 'No-show', danger: true },
  ],
  Serving: [
    { label: 'Complete', status: 'Completed' },
    { label: 'Cancel', status: 'Cancelled', danger: true },
  ],
};

function Content({ providerId }: { providerId: string }) {
  const services = useApi(async () => (await api.get<Service[]>(`/providers/${providerId}/services`, { includeInactive: 'true' })).filter((s) => s.isActive && s.supportsTokens), [providerId]);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (services.data && services.data.length > 0 && !services.data.some((s) => s.id === serviceId)) setServiceId(services.data[0].id);
  }, [services.data, serviceId]);

  const queue = useApi(() => (serviceId ? api.get<Token[]>(`/providers/${providerId}/queue`, { serviceId }) : Promise.resolve([] as Token[])), [serviceId]);
  useSocketEvent('queue:changed', () => queue.silentReload());
  useSocketReconnect(() => queue.silentReload());

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      await queue.silentReload();
    } catch (e) {
      setError(errorMessage(e));
      queue.silentReload();
    } finally {
      setBusy(null);
    }
  };

  const callNext = () => run('next', () => api.post(`/providers/${providerId}/queue/call-next`, { serviceId }));

  const change = (t: Token, status: TokenStatus, danger?: boolean) => {
    const go = () => run(t.id, () => api.patch(`/tokens/${t.id}/status`, { status }));
    if (danger) {
      Alert.alert(`Mark token #${t.tokenNumber} as ${status}?`, 'The customer will be notified.', [
        { text: 'Back', style: 'cancel' },
        { text: status, style: 'destructive', onPress: go },
      ]);
    } else go();
  };

  return (
    <Async loading={services.loading} error={services.error} onRetry={services.reload}>
      {services.data && services.data.length === 0 ? (
        <EmptyState icon="people-outline" title="No queue yet" message="Publish a service that supports tokens to start taking customers." />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: space.sm, paddingHorizontal: 4 }} style={{ marginHorizontal: -4, marginBottom: space.md }}>
            {(services.data ?? []).map((s) => (
              <NeuChip key={s.id} label={s.name} selected={serviceId === s.id} onPress={() => setServiceId(s.id)} />
            ))}
          </ScrollView>
          <InlineMessage text={error} />
          <NeuButton title="Call next customer" icon="megaphone" variant="primary" loading={busy === 'next'} disabled={!queue.data?.some((t) => t.status === 'Waiting')} onPress={callNext} />
          <View style={{ height: space.xl }} />
          <Async loading={queue.loading} error={queue.error} onRetry={queue.reload}>
            {queue.data && queue.data.length > 0 ? (
              queue.data.map((t) => (
                <NeuCard key={t.id} style={{ marginBottom: space.lg }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
                    <NeuView variant="inset" depth={3} radius={radius.pill} style={{ width: 60, height: 60, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 22, fontWeight: '800', color: colors.primary }}>{t.tokenNumber}</Text>
                    </NeuView>
                    <View style={{ flex: 1 }}>
                      <Text style={font.subheading} numberOfLines={1}>
                        {t.customerName ?? 'Customer'}
                      </Text>
                      <StatusBadge status={t.status} />
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.lg }}>
                    {(ACTIONS[t.status] ?? []).map((a) => (
                      <NeuButton key={a.status} title={a.label} small variant={a.danger ? 'danger' : 'primary'} loading={busy === t.id} onPress={() => change(t, a.status, a.danger)} />
                    ))}
                  </View>
                </NeuCard>
              ))
            ) : (
              <EmptyState icon="checkmark-done-outline" title="Queue is empty" message="New tokens appear here instantly." />
            )}
          </Async>
        </>
      )}
    </Async>
  );
}

export default function ProviderQueue() {
  return (
    <Screen title="Live queue">
      <ProviderGate>{(id) => <Content providerId={id} />}</ProviderGate>
    </Screen>
  );
}
