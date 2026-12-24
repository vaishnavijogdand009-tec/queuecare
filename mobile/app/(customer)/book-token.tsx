import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { Async, InlineMessage } from '../../components/states';
import { NeuButton, NeuCard } from '../../components/neu';
import { api, ApiError, errorMessage } from '../../lib/api';
import { formatDuration, randomKey } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import { href } from '../../lib/nav';
import { font, space } from '../../lib/theme';
import type { Provider, Service, Token } from '../../lib/types';

export default function BookToken() {
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const router = useRouter();
  const state = useApi(() => api.get<{ service: Service; provider: Provider }>(`/services/${serviceId}`), [serviceId]);
  // One key per screen visit: if the request is retried after a network drop, the server returns
  // the same token instead of creating a second one.
  const idempotencyKey = useRef(randomKey());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingTokenId, setExistingTokenId] = useState<string | null>(null);

  const confirm = async () => {
    if (!state.data) return;
    setBusy(true);
    setError(null);
    try {
      const token = await api.post<Token>('/tokens', {
        providerId: state.data.provider.id,
        serviceId: state.data.service.id,
        idempotencyKey: idempotencyKey.current,
      });
      router.replace(href(`/(customer)/queue/${token.id}`));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'DUPLICATE_ACTIVE_TOKEN') {
        setError('You already have an active token for this service today.');
        // Find it so the person can jump straight to it.
        try {
          const active = await api.getPage<Token>('/me/tokens', { status: 'active', limit: 20 });
          setExistingTokenId(active.data.find((t) => t.serviceId === state.data?.service.id)?.id ?? null);
        } catch {
          setExistingTokenId(null);
        }
      } else {
        setError(errorMessage(e));
      }
    } finally {
      setBusy(false);
    }
  };

  const s = state.data?.service;
  const p = state.data?.provider;

  return (
    <Screen title="Confirm token" back>
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        {s && p ? (
          <>
            <NeuCard style={{ gap: space.sm }}>
              <Text style={font.label}>Service</Text>
              <Text style={font.heading}>{s.name}</Text>
              <Text style={font.muted}>{p.organisationName}</Text>
              <Text style={[font.muted, { marginTop: space.sm }]}>Typical duration: {formatDuration(s.estimatedDurationMinutes)}</Text>
            </NeuCard>
            <View style={{ height: space.xl }} />
            <Text style={font.muted}>
              Your token number is assigned by the provider's system when you confirm. Waiting times shown later are estimates and can change.
            </Text>
            <View style={{ height: space.xl }} />
            <InlineMessage text={error} />
            {existingTokenId ? <NeuButton title="View my token" onPress={() => router.replace(href(`/(customer)/queue/${existingTokenId}`))} style={{ marginBottom: space.lg }} /> : null}
            <NeuButton title="Confirm and get token" icon="ticket" variant="primary" loading={busy} onPress={confirm} />
          </>
        ) : null}
      </Async>
    </Screen>
  );
}
