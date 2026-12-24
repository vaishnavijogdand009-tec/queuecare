import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { NeuButton, NeuCard, NeuInput } from '../../../components/neu';
import { InlineMessage } from '../../../components/states';
import { api, errorMessage } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { href } from '../../../lib/nav';
import { font, space } from '../../../lib/theme';
import type { User } from '../../../lib/types';

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (name.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.patch<{ user: User }>('/auth/me', { name: name.trim(), phone: phone.trim() || undefined });
      setUser(res.user);
      setEditing(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const confirmLogout = () =>
    Alert.alert('Sign out?', 'You will need to sign in again.', [
      { text: 'Stay signed in', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => logout() },
    ]);

  return (
    <Screen title="Profile">
      <NeuCard style={{ gap: space.xs }}>
        {editing ? (
          <>
            <InlineMessage text={error} />
            <NeuInput label="Full name" value={name} onChangeText={setName} />
            <NeuInput label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <NeuButton title="Cancel" small onPress={() => setEditing(false)} style={{ flex: 1 }} />
              <NeuButton title="Save" small variant="primary" loading={busy} onPress={save} style={{ flex: 1 }} />
            </View>
          </>
        ) : (
          <>
            <Text style={font.heading}>{user?.name}</Text>
            <Text style={font.muted}>{user?.email}</Text>
            <Text style={font.muted}>{user?.phone || 'No phone number'}</Text>
            <NeuButton title="Edit details" icon="create-outline" small onPress={() => setEditing(true)} style={{ marginTop: space.lg }} />
          </>
        )}
      </NeuCard>
      <View style={{ height: space.xl }} />
      <NeuButton title="History" icon="time-outline" onPress={() => router.push(href('/(customer)/history'))} />
      <View style={{ height: space.lg }} />
      <NeuButton title="Notifications" icon="notifications-outline" onPress={() => router.push(href('/(customer)/notifications'))} />
      <View style={{ height: space.lg }} />
      <NeuButton title="Sign out" icon="log-out-outline" variant="danger" onPress={confirmLogout} />
      <Text style={[font.muted, { textAlign: 'center', marginTop: space.xxl, fontSize: 12 }]}>
        Your location is used only while the app is open, to show nearby providers. It is not stored.
      </Text>
    </Screen>
  );
}
