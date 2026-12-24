import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { ProviderGate } from '../../../components/provider';
import { StatTile } from '../../../components/cards';
import { Async, InlineMessage } from '../../../components/states';
import { NeuButton, SectionTitle } from '../../../components/neu';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { useApi } from '../../../lib/hooks';
import { href } from '../../../lib/nav';
import { useSocketEvent } from '../../../lib/socket';
import { colors, font, space } from '../../../lib/theme';
import type { Dashboard as DashboardData } from '../../../lib/types';

function Content({ providerId }: { providerId: string }) {
  const router = useRouter();
  const state = useApi(() => api.get<DashboardData>(`/providers/${providerId}/dashboard`), [providerId]);
  useSocketEvent('queue:changed', () => state.silentReload());
  useSocketEvent('appointment:changed', () => state.silentReload());
  const d = state.data;

  return (
    <Async loading={state.loading} error={state.error} onRetry={state.reload}>
      {d ? (
        <>
          {!d.setup.hasLocation ? (
            <>
              <InlineMessage tone="info" text="Add your location so customers can find you on the map and in nearby search." />
              <NeuButton title="Set location" icon="location-outline" variant="primary" onPress={() => router.push(href('/(provider)/location-setup'))} style={{ marginBottom: space.xl }} />
            </>
          ) : null}
          {d.services.active === 0 ? (
            <>
              <InlineMessage tone="info" text="You have no published services yet. A service needs an image before it can be published." />
              <NeuButton title="Add a service" icon="add-circle-outline" onPress={() => router.push(href('/(provider)/service-form/new'))} style={{ marginBottom: space.xl }} />
            </>
          ) : null}
          {!d.setup.isActive ? <InlineMessage text="Your organisation is paused, so customers cannot find it or book. Turn it back on in Settings." /> : null}

          <SectionTitle title={`Today's queue (${d.queueDate})`} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
            <StatTile label="Waiting" value={d.today.Waiting} tone={colors.info} />
            <StatTile label="Called" value={d.today.Called} tone={colors.warning} />
            <StatTile label="Serving" value={d.today.Serving} />
            <StatTile label="Completed" value={d.today.Completed} tone={colors.success} />
          </View>
          <View style={{ height: space.xl }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
            <StatTile label="Upcoming appointments" value={d.upcomingAppointments} />
            <StatTile label="Published services" value={d.services.active} />
          </View>
          {d.services.drafts > 0 ? <Text style={[font.muted, { marginTop: space.lg }]}>{d.services.drafts} draft service(s) are not visible to customers.</Text> : null}

          <View style={{ gap: space.lg, marginTop: space.xxl }}>
            <NeuButton title="Open live queue" icon="people" variant="primary" onPress={() => router.push(href('/(provider)/(tabs)/queue'))} />
            <NeuButton title="View reports" icon="bar-chart-outline" onPress={() => router.push(href('/(provider)/reports'))} />
          </View>
        </>
      ) : null}
    </Async>
  );
}

export default function Dashboard() {
  const { provider } = useAuth();
  return (
    <Screen title={provider?.organisationName ?? 'Dashboard'} subtitle="Provider dashboard">
      <ProviderGate>{(id) => <Content providerId={id} />}</ProviderGate>
    </Screen>
  );
}
