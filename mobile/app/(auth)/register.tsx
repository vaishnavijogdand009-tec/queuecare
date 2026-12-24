import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { NeuButton, NeuInput, Segmented } from '../../components/neu';
import { InlineMessage } from '../../components/states';
import { errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { colors, font, space } from '../../lib/theme';
import type { Role } from '../../lib/types';

export default function Register() {
  const { register } = useAuth();
  const router = useRouter();
  const [role, setRole] = useState<Role>('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const submit = async () => {
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Enter a valid email address.';
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errors.password = 'Use at least 8 characters with a letter and a number.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setBusy(true);
    setError(null);
    try {
      await register({ name: name.trim(), email, password, role, phone });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Create your account" back>
      <Text style={[font.label, { marginBottom: space.sm, marginLeft: 4 }]}>I am a</Text>
      <Segmented
        options={[
          { key: 'customer', label: 'Customer' },
          { key: 'provider', label: 'Service provider' },
        ]}
        value={role}
        onChange={(k) => setRole(k as Role)}
      />
      <View style={{ height: space.xl }} />
      <InlineMessage text={error} />
      <NeuInput label="Full name" icon="person-outline" value={name} onChangeText={setName} autoComplete="name" error={fieldErrors.name} />
      <NeuInput label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" error={fieldErrors.email} />
      <NeuInput label="Phone (optional)" icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      <NeuInput label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" hint="At least 8 characters, with a letter and a number." error={fieldErrors.password} />
      <NeuButton title={role === 'provider' ? 'Create provider account' : 'Create account'} variant="primary" loading={busy} onPress={submit} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.xxl, gap: 6 }}>
        <Text style={font.muted}>Already registered?</Text>
        <Text style={{ color: colors.primary, fontWeight: '800' }} onPress={() => router.replace('/(auth)/login')} accessibilityRole="link">
          Sign in
        </Text>
      </View>
    </Screen>
  );
}
