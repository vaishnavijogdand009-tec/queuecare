import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { BarRow, ProviderGate } from '../../components/provider';
import { StatTile } from '../../components/cards';
import { Async, EmptyState } from '../../components/states';
import { NeuCard, NeuChip, SectionTitle } from '../../components/neu';
import { api } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { colors, font, space } from '../../lib/theme';
import type { ReportSummary } from '../../lib/types';
import { statusColor } from '../../lib/theme';

function Content({ providerId }: { providerId: string }) {
  const [days, setDays] = useState(7);
  const state = useApi(() => {
    const to = new Date();
    const from = new Date(to.getTime() - days * 24 * 3600 * 1000);
    return api.get<ReportSummary>(`/providers/${providerId}/reports/summary`, { from: from.toISOString(), to: to.toISOString() });
  }, [days]);
  const r = state.data;
  const statusEntries = r ? Object.entries(r.tokens.byStatus) : [];
  const maxStatus = Math.max(0, ...statusEntries.map(([, v]) => v));
  const maxService = Math.max(0, ...(r?.tokens.byService.map((s) => s.count) ?? [0]));
  const maxDay = Math.max(0, ...(r?.tokens.byDay.map((d) => d.count) ?? [0]));

  return (
    <>
      <View style={{ flexDirection: 'row' }}>
        <NeuChip label="Last 7 days" selected={days === 7} onPress={() => setDays(7)} />
        <NeuChip label="Last 30 days" selected={days === 30} onPress={() => setDays(30)} />
      </View>
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        {r && r.tokens.total === 0 && r.appointments.total === 0 ? (
          <EmptyState icon="bar-chart-outline" title="No activity in this period" message="Reports fill in as customers take tokens and book appointments." />
        ) : r ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
              <StatTile label="Tokens" value={r.tokens.total} />
              <StatTile label="Appointments" value={r.appointments.total} />
              <StatTile label="Avg wait to be called" value={r.tokens.averageWaitMinutes === null ? 'n/a' : `${r.tokens.averageWaitMinutes} min`} tone={colors.info} />
            </View>
            <SectionTitle title="Tokens by status" />
            <NeuCard>
              {statusEntries.map(([k, v]) => (
                <BarRow key={k} label={k} value={v} max={maxStatus} color={statusColor(k)} />
              ))}
            </NeuCard>
            <SectionTitle title="Tokens by service" />
            <NeuCard>
              {r.tokens.byService.map((s) => (
                <BarRow key={s.serviceId} label={s.name} value={s.count} max={maxService} />
              ))}
            </NeuCard>
            <SectionTitle title="Tokens per day" />
            <NeuCard>
              {r.tokens.byDay.map((d) => (
                <BarRow key={d.date} label={d.date} value={d.count} max={maxDay} color={colors.info} />
              ))}
            </NeuCard>
            <Text style={[font.muted, { fontSize: 12, marginTop: space.lg }]}>Wait time is the time from taking a token until it was called.</Text>
          </>
        ) : null}
      </Async>
    </>
  );
}

export default function Reports() {
  return (
    <Screen title="Reports" back>
      <ProviderGate>{(id) => <Content providerId={id} />}</ProviderGate>
    </Screen>
  );
}
