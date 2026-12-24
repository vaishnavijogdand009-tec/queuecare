import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { href } from '../lib/nav';
import { colors, font, radius, space } from '../lib/theme';
import { EmptyState } from './states';
import { NeuView } from './neu';

// Renders children only once the provider has created an organisation profile.
export function ProviderGate({ children }: { children: (providerId: string) => React.ReactNode }) {
  const { provider } = useAuth();
  const router = useRouter();
  if (!provider) {
    return (
      <EmptyState
        icon="business-outline"
        title="Set up your organisation"
        message="Add your organisation details first. Customers can find you once you add a location and publish a service."
        actionLabel="Set up organisation"
        onAction={() => router.push(href('/(provider)/profile-setup'))}
      />
    );
  }
  return <>{children(provider.id)}</>;
}

export function BarRow({ label, value, max, color = colors.primary }: { label: string; value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0;
  return (
    <View style={{ marginBottom: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={[font.body, { flex: 1 }]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={font.subheading}>{value}</Text>
      </View>
      <NeuView variant="inset" depth={2} radius={radius.pill} style={{ height: 14, justifyContent: 'center', padding: 2 }}>
        <View style={{ width: `${value > 0 ? pct : 0}%`, height: 8, borderRadius: 4, backgroundColor: color }} />
      </NeuView>
    </View>
  );
}
