import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radius, space } from '../lib/theme';
import { NeuButton, NeuView } from './neu';

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <View style={{ paddingVertical: 64, alignItems: 'center' }} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[font.muted, { marginTop: space.md }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon = 'file-tray-outline', title, message, actionLabel, onAction }: { icon?: React.ComponentProps<typeof Ionicons>['name']; title: string; message?: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: space.lg }}>
      <NeuView variant="inset" depth={5} radius={radius.pill} style={{ width: 88, height: 88, alignItems: 'center', justifyContent: 'center', marginBottom: space.xl }}>
        <Ionicons name={icon} size={36} color={colors.textMuted} />
      </NeuView>
      <Text style={[font.heading, { textAlign: 'center' }]}>{title}</Text>
      {message ? <Text style={[font.muted, { textAlign: 'center', marginTop: space.sm }]}>{message}</Text> : null}
      {actionLabel && onAction ? <NeuButton title={actionLabel} onPress={onAction} style={{ marginTop: space.xl }} /> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: space.lg }} accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={44} color={colors.danger} />
      <Text style={[font.heading, { marginTop: space.md, textAlign: 'center' }]}>Could not load this screen</Text>
      <Text style={[font.muted, { textAlign: 'center', marginTop: space.sm }]}>{message}</Text>
      {onRetry ? <NeuButton title="Try again" icon="refresh" onPress={onRetry} style={{ marginTop: space.xl }} /> : null}
    </View>
  );
}

export function InlineMessage({ text, tone = 'error' }: { text: string | null; tone?: 'error' | 'info' }) {
  if (!text) return null;
  const color = tone === 'error' ? colors.danger : colors.info;
  return (
    <NeuView variant="inset" depth={3} radius={radius.md} padding={space.md} style={{ marginBottom: space.lg, flexDirection: 'row', gap: space.sm }}>
      <Ionicons name={tone === 'error' ? 'alert-circle' : 'information-circle'} size={20} color={color} />
      <Text style={{ flex: 1, color, fontSize: 14, fontWeight: '600', lineHeight: 20 }} accessibilityLiveRegion="polite">
        {text}
      </Text>
    </NeuView>
  );
}

// Standard loader wrapper for screens built on useApi.
export function Async({ loading, error, onRetry, children }: { loading: boolean; error: string | null; onRetry: () => void; children: React.ReactNode }) {
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  return <>{children}</>;
}
