import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { AddressLine } from '../../../components/cards';
import { InlineMessage } from '../../../components/states';
import { NeuButton, NeuCard, NeuSwitch } from '../../../components/neu';
import { api, errorMessage } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { categoryLabel } from '../../../lib/config';
import { href } from '../../../lib/nav';
import { font, space } from '../../../lib/theme';
import type { Provider } from '../../../lib/types';

export default function ProviderSettings() {
  const { user, provider, setProvider, logout } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const toggleActive = async (value: boolean) => {
    if (!provider) return;
    setError(null);
    try {
      setProvider(await api.patch<Provider>(`/providers/${provider.id}`, { isActive: value }));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Screen title="Settings" subtitle={user?.email}>
      <InlineMessage text={error} />
      {provider ? (
        <>
          <NeuCard style={{ gap: space.sm }}>
            <Text style={font.heading}>{provider.organisationName}</Text>
            <Text style={font.muted}>{categoryLabel(provider.category)}</Text>
            <AddressLine provider={provider} />
            <Text style={font.muted}>{provider.location ? 'Location set' : 'Location not set yet'}</Text>
          </NeuCard>
          <NeuCard style={{ marginTop: space.xl }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: space.lg }}>
                <Text style={font.subheading}>Accepting customers</Text>
                <Text style={font.muted}>Turn off to hide your organisation and stop new bookings.</Text>
              </View>
              <NeuSwitch label="Accepting customers" value={provider.isActive} onValueChange={toggleActive} />
            </View>
          </NeuCard>
          <View style={{ gap: space.lg, marginTop: space.xl }}>
            <NeuButton title="Edit organisation profile" icon="create-outline" onPress={() => router.push(href('/(provider)/profile-setup'))} />
            <NeuButton title="Set or change location" icon="location-outline" onPress={() => router.push(href('/(provider)/location-setup'))} />
            <NeuButton title="Reports" icon="bar-chart-outline" onPress={() => router.push(href('/(provider)/reports'))} />
          </View>
        </>
      ) : (
        <NeuButton title="Set up organisation" variant="primary" icon="business-outline" onPress={() => router.push(href('/(provider)/profile-setup'))} />
      )}
      <View style={{ height: space.xl }} />
      <NeuButton
        title="Sign out"
        icon="log-out-outline"
        variant="danger"
        onPress={() => Alert.alert('Sign out?', 'You will need to sign in again.', [{ text: 'Stay signed in', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => logout() }])}
      />
    </Screen>
  );
}
