import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { AppointmentRow, TokenRow } from '../../../components/cards';
import { Async, EmptyState, InlineMessage } from '../../../components/states';
import { NeuButton, Segmented } from '../../../components/neu';
import { api, errorMessage } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { href } from '../../../lib/nav';
import { useSocketEvent } from '../../../lib/socket';
import { space } from '../../../lib/theme';
import type { Appointment, Token } from '../../../lib/types';

export default function Activity() {
  const router = useRouter();
  const [tab, setTab] = useState('tokens');
  const [error, setError] = useState<string | null>(null);
  const state = useApi(async () => {
    const [tokens, appts] = await Promise.all([
      api.getPage<Token>('/me/tokens', { status: 'active', limit: 30 }),
      api.getPage<Appointment>('/me/appointments', { upcoming: 'true', limit: 30 }),
    ]);
    return { tokens: tokens.data, appts: appts.data };
  });
  useSocketEvent('token:updated', () => state.silentReload());
  useSocketEvent('appointment:updated', () => state.silentReload());

  const cancelAppointment = (a: Appointment) =>
    Alert.alert('Cancel appointment?', `${a.serviceName ?? 'Appointment'} will be released for others.`, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel appointment',
        style: 'destructive',
        onPress: async () => {
          setError(null);
          try {
            await api.post(`/appointments/${a.id}/cancel`);
            state.silentReload();
          } catch (e) {
            setError(errorMessage(e));
          }
        },
      },
    ]);

  return (
    <Screen title="Activity" refreshing={state.refreshing} onRefresh={state.refresh}>
      <Segmented options={[{ key: 'tokens', label: 'Tokens' }, { key: 'appointments', label: 'Appointments' }]} value={tab} onChange={setTab} />
      <View style={{ height: space.xl }} />
      <InlineMessage text={error} />
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        {tab === 'tokens' ? (
          state.data && state.data.tokens.length > 0 ? (
            state.data.tokens.map((t) => <TokenRow key={t.id} token={t} onPress={() => router.push(href(`/(customer)/queue/${t.id}`))} />)
          ) : (
            <EmptyState icon="ticket-outline" title="No active tokens" message="Tokens you take today will appear here." actionLabel="Find a service" onAction={() => router.push(href('/(customer)/(tabs)/search'))} />
          )
        ) : state.data && state.data.appts.length > 0 ? (
          state.data.appts.map((a) => (
            <AppointmentRow key={a.id} appointment={a} footer={<NeuButton title="Cancel appointment" variant="danger" small onPress={() => cancelAppointment(a)} style={{ marginTop: space.lg }} />} />
          ))
        ) : (
          <EmptyState icon="calendar-outline" title="No upcoming appointments" message="Book a slot from any service that supports appointments." />
        )}
        <View style={{ height: space.lg }} />
        <NeuButton title="View full history" icon="time-outline" onPress={() => router.push(href('/(customer)/history'))} />
      </Async>
    </Screen>
  );
}
