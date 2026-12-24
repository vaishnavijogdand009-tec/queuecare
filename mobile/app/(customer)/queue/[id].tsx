import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../../components/Screen';
import { Async, InlineMessage } from '../../../components/states';
import { NeuButton, NeuCard, NeuView, StatusBadge } from '../../../components/neu';
import { api, errorMessage } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { href } from '../../../lib/nav';
import { getSocket, useSocketEvent } from '../../../lib/socket';
import { colors, font, radius, space } from '../../../lib/theme';
import type { Token } from '../../../lib/types';

const ACTIVE = ['Waiting', 'Called', 'Serving'];

function Fact({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Ionicons name={icon} size={20} color={colors.textMuted} />
      <Text style={[font.body, { flex: 1 }]}>{label}</Text>
      <Text style={font.subheading}>{value}</Text>
    </View>
  );
}

export default function LiveQueue() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const state = useApi(() => api.get<Token>(`/tokens/${id}`), [id]);
  const token = state.data;
  const active = !!token && ACTIVE.includes(token.status);
  const [live, setLive] = useState<boolean>(!!getSocket()?.connected);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const join = useCallback(() => {
    if (token && active) getSocket()?.emit('queue:join', { serviceId: token.serviceId });
  }, [token, active]);

  useEffect(() => {
    join();
    return () => {
      if (token) getSocket()?.emit('queue:leave', { serviceId: token.serviceId });
    };
  }, [join, token]);

  useSocketEvent<Token>('token:updated', (t) => {
    if (t.id === id) state.setData(t);
  });
  useSocketEvent('queue:updated', () => state.silentReload());
  useSocketEvent('connect', () => {
    setLive(true);
    join();
    state.silentReload(); // after a reconnect, trust the server over any missed events
  });
  useSocketEvent('disconnect', () => setLive(false));

  // Fallback while the live connection is down.
  useEffect(() => {
    if (live || !active) return;
    const t = setInterval(() => state.silentReload(), 20000);
    return () => clearInterval(t);
  }, [live, active, state]);

  const cancel = () =>
    Alert.alert('Cancel this token?', 'You will lose your place in the queue.', [
      { text: 'Keep token', style: 'cancel' },
      {
        text: 'Cancel token',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          setError(null);
          try {
            state.setData(await api.post<Token>(`/tokens/${id}/cancel`));
          } catch (e) {
            setError(errorMessage(e));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  const waitText = !token
    ? ''
    : token.status === 'Called' || token.status === 'Serving'
    ? 'Your turn'
    : token.estimatedWaitMinutes === null || token.estimatedWaitMinutes === undefined
    ? 'Not available'
    : token.estimatedWaitMinutes === 0
    ? 'Any moment'
    : `About ${token.estimatedWaitMinutes} min`;

  return (
    <Screen title="Live queue" subtitle={token ? `${token.serviceName ?? ''} · ${token.providerName ?? ''}` : undefined} back refreshing={state.refreshing} onRefresh={state.refresh}>
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        {token ? (
          <>
            <NeuView depth={10} radius={radius.lg} padding={space.xl} style={{ alignItems: 'center' }}>
              <Text style={font.label}>Your token</Text>
              <NeuView variant="inset" depth={6} radius={radius.pill} style={{ width: 168, height: 168, alignItems: 'center', justifyContent: 'center', marginVertical: space.lg }}>
                <Text style={font.number} accessibilityLabel={`Token number ${token.tokenNumber}`}>
                  {token.tokenNumber}
                </Text>
              </NeuView>
              <StatusBadge status={token.status} />
              {token.status === 'Called' ? <Text style={[font.subheading, { color: colors.warning, marginTop: space.md, textAlign: 'center' }]}>You are being called. Please go to the counter.</Text> : null}
            </NeuView>

            {active ? (
              <NeuCard style={{ marginTop: space.xl, gap: space.lg }}>
                <Fact icon="megaphone-outline" label="Now serving" value={token.nowServing ? `#${token.nowServing}` : 'Not started'} />
                <Fact icon="people-outline" label="Your position" value={token.position ? `${token.position}` : token.position === 0 ? 'Now' : '-'} />
                <Fact icon="time-outline" label="Estimated wait" value={waitText} />
                <Text style={[font.muted, { fontSize: 12 }]}>Estimates are approximate. They change with service times, breaks and missed turns.</Text>
              </NeuCard>
            ) : (
              <NeuCard style={{ marginTop: space.xl }}>
                <Text style={font.body}>This token is {token.status.toLowerCase()}. It no longer holds a place in the queue.</Text>
              </NeuCard>
            )}

            {active ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.lg }} accessibilityLiveRegion="polite">
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: live ? colors.success : colors.warning }} />
                <Text style={font.muted}>{live ? 'Live updates on' : 'Reconnecting. Pull down to refresh.'}</Text>
              </View>
            ) : null}

            <View style={{ height: space.xl }} />
            <InlineMessage text={error} />
            {token.status === 'Waiting' ? <NeuButton title="Cancel token" variant="danger" loading={busy} onPress={cancel} /> : null}
            {!active ? <NeuButton title="Back to home" onPress={() => router.replace(href('/(customer)/(tabs)/home'))} /> : null}
          </>
        ) : null}
      </Async>
    </Screen>
  );
}
