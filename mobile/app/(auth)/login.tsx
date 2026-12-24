import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { NeuButton, NeuInput } from '../../components/neu';
import { InlineMessage } from '../../components/states';
import { errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { colors, font, space } from '../../lib/theme';

export default function Login() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Welcome back" subtitle="Sign in to continue" back>
      <InlineMessage text={error} />
      <NeuInput label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
      <NeuInput label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="password" placeholder="Your password" onSubmitEditing={submit} returnKeyType="go" />
      <Text
        style={{ color: colors.primary, fontWeight: '700', textAlign: 'right', marginTop: -space.sm, marginBottom: space.lg }}
        onPress={() => router.push('/(auth)/forgot-password')}
        accessibilityRole="link"
      >
        Forgot password?
      </Text>
      <NeuButton title="Sign in" variant="primary" loading={busy} onPress={submit} style={{ marginTop: space.md }} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.xxl, gap: 6 }}>
        <Text style={font.muted}>New to QueueCare?</Text>
        <Text style={{ color: colors.primary, fontWeight: '800' }} onPress={() => router.replace('/(auth)/register')} accessibilityRole="link">
          Create an account
        </Text>
      </View>
    </Screen>
  );
}
