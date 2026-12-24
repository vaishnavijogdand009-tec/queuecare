import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { NeuButton, NeuInput } from '../../components/neu';
import { InlineMessage } from '../../components/states';
import { api, errorMessage } from '../../lib/api';
import { colors, font, space } from '../../lib/theme';

const RESEND_SECONDS = 60; // matches the server-side cooldown

export default function ResetPassword() {
  const params = useLocalSearchParams<{ email?: string }>();
  const router = useRouter();
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>('If an account exists for that email, a 6-digit code is on its way. It expires in 15 minutes.');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async () => {
    const errors: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Enter your email address.';
    if (!/^\d{6}$/.test(code.trim())) errors.code = 'Enter the 6-digit code from the email.';
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errors.password = 'Use at least 8 characters with a letter and a number.';
    }
    if (confirm !== password) errors.confirm = 'The passwords do not match.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setBusy(true);
    setError(null);
    try {
      await api.post('/auth/reset-password', { email: email.trim(), code: code.trim(), newPassword: password }, false);
      Alert.alert('Password updated', 'Sign in with your new password.');
      router.replace('/(auth)/login');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setFieldErrors({ email: 'Enter your email address first.' });
      return;
    }
    setResending(true);
    setError(null);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() }, false);
      setInfo('If an account exists for that email, a new code has been sent. Older codes no longer work.');
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen title="Enter your code" back>
      <InlineMessage text={info} tone="info" />
      <InlineMessage text={error} />
      <NeuInput label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={fieldErrors.email} />
      <NeuInput label="6-digit code" icon="keypad-outline" value={code} onChangeText={(v: string) => setCode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" textContentType="oneTimeCode" error={fieldErrors.code} />
      <NeuInput label="New password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." error={fieldErrors.password} />
      <NeuInput label="Confirm new password" icon="lock-closed-outline" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" error={fieldErrors.confirm} />
      <NeuButton title="Update password" variant="primary" loading={busy} onPress={submit} />
      <View style={{ marginTop: space.xl, alignItems: 'center', gap: space.sm }}>
        <NeuButton title={cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'} small disabled={cooldown > 0} loading={resending} onPress={resend} />
        <Text style={[font.muted, { textAlign: 'center', fontSize: 12, color: colors.textMuted }]}>
          After a reset you are signed out on every device.
        </Text>
      </View>
    </Screen>
  );
}
