import React, { useState } from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { ImageUploadBox } from '../../../components/ImageUploadBox';
import { Async, InlineMessage } from '../../../components/states';
import { NeuButton } from '../../../components/neu';
import { api, errorMessage } from '../../../lib/api';
import { useApi } from '../../../lib/hooks';
import { font, space } from '../../../lib/theme';
import type { Provider, Service } from '../../../lib/types';

export default function ServiceImage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const state = useApi(() => api.get<{ service: Service; provider: Provider }>(`/services/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const service = state.data?.service;

  const publish = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/services/${id}`, { isActive: true });
      router.replace('/(provider)/(tabs)/services' as never);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Service image" subtitle={service?.name} back>
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        {service ? (
          <>
            <Text style={[font.muted, { marginBottom: space.lg }]}>Customers see this image on the service page. A service must have an image before it can be published.</Text>
            <ImageUploadBox
              purpose="service"
              currentUrl={service.imageUrl}
              onUploaded={async (publicId) => {
                await api.patch(`/services/${id}`, { imagePublicId: publicId });
                await state.silentReload();
              }}
            />
            <InlineMessage text={error} />
            {service.imageUrl && !service.isActive ? <NeuButton title="Publish service" icon="rocket-outline" variant="primary" loading={busy} onPress={publish} style={{ marginTop: space.xl }} /> : null}
            <NeuButton title={service.isActive ? 'Done' : 'Save as draft'} onPress={() => router.replace('/(provider)/(tabs)/services' as never)} style={{ marginTop: space.lg }} />
          </>
        ) : null}
      </Async>
    </Screen>
  );
}
