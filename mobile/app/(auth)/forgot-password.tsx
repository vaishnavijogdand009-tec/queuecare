import React, { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { NeuButton, NeuInput } from '../../components/neu';
import { InlineMessage } from '../../components/states';
import { api, errorMessage } from '../../lib/api';
import { font, space } from '../../lib/theme';

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setError('Enter the email address you registered with.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post('/auth/forgot-password', { email: value }, false);
      // The server answers the same way whether or not the email has an account.
      router.push({ pathname: '/(auth)/reset-password', params: { email: value } } as never);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Reset your password" subtitle="We will email you a 6-digit code." back>
      <InlineMessage text={error} />
      <NeuInput label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" onSubmitEditing={submit} returnKeyType="send" />
      <NeuButton title="Send reset code" variant="primary" loading={busy} onPress={submit} />
      <Text style={[font.muted, { marginTop: space.xl, textAlign: 'center' }]}>
        For your privacy we show the same message whether or not an account exists for this email.
      </Text>
    </Screen>
  );
}
