import React from 'react';
import { useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { ProviderGate } from '../../../components/provider';
import { ServiceCard } from '../../../components/cards';
import { Async, EmptyState } from '../../../components/states';
import { IconButton } from '../../../components/neu';
import { api } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { href } from '../../../lib/nav';
import type { Service } from '../../../lib/types';

function Content({ providerId }: { providerId: string }) {
  const router = useRouter();
  const state = useApi(() => api.get<Service[]>(`/providers/${providerId}/services`, { includeInactive: 'true' }), [providerId]);
  return (
    <Async loading={state.loading} error={state.error} onRetry={state.reload}>
      {state.data && state.data.length > 0 ? (
        state.data.map((s) => <ServiceCard key={s.id} service={s} onPress={() => router.push(href(`/(provider)/service-form/${s.id}`))} />)
      ) : (
        <EmptyState icon="list-outline" title="No services yet" message="Add the services customers can take a token or book for." actionLabel="Add a service" onAction={() => router.push(href('/(provider)/service-form/new'))} />
      )}
    </Async>
  );
}

export default function ProviderServices() {
  const router = useRouter();
  return (
    <Screen title="Services" right={<IconButton icon="add" label="Add service" onPress={() => router.push(href('/(provider)/service-form/new'))} />}>
      <ProviderGate>{(id) => <Content providerId={id} />}</ProviderGate>
    </Screen>
  );
}
