import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { categoryLabel, CATEGORIES } from '../lib/config';
import { colors, font, inset, radius, raised, space } from '../lib/theme';
import { formatAddress, formatDateTime, formatDistance, formatDuration, formatMoney, formatTime } from '../lib/format';
import type { Appointment, Provider, Service, Token } from '../lib/types';
import { NeuCard, NeuView, StatusBadge, Tag } from './neu';

export function Thumb({ uri, size = 72, round = radius.md, icon = 'image-outline' }: { uri?: string | null; size?: number; round?: number; icon?: React.ComponentProps<typeof Ionicons>['name'] }) {
  return (
    <NeuView variant="inset" depth={3} radius={round} style={{ width: size, height: size, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : (
        <Ionicons name={icon} size={size * 0.38} color={colors.disabled} />
      )}
    </NeuView>
  );
}

export function ProviderCard({ provider, onPress }: { provider: Provider; onPress?: () => void }) {
  const router = useRouter();
  const icon = (CATEGORIES.find((c) => c.key === provider.category)?.icon ?? 'business-outline') as React.ComponentProps<typeof Ionicons>['name'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${provider.organisationName}, ${categoryLabel(provider.category)}`}
      onPress={onPress ?? (() => router.push(`/(customer)/provider/${provider.id}` as never))}
      style={({ pressed }) => ({ marginBottom: space.lg, borderRadius: radius.lg, boxShadow: pressed ? inset(4) : raised(6) })}
    >
      <View style={{ flexDirection: 'row', padding: space.lg, gap: space.lg, backgroundColor: colors.bg, borderRadius: radius.lg }}>
        <Thumb uri={provider.profileImageUrl} icon={icon} />
        <View style={{ flex: 1 }}>
          <Text style={font.subheading} numberOfLines={2}>
            {provider.organisationName}
          </Text>
          <Text style={[font.muted, { marginTop: 2 }]} numberOfLines={1}>
            {provider.address?.area || provider.address?.city || 'Location not listed'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.sm }}>
            <Tag label={categoryLabel(provider.category)} />
            {provider.distanceMeters !== undefined ? <Tag icon="navigate-outline" label={formatDistance(provider.distanceMeters)} /> : null}
          </View>
          {provider.serviceNames && provider.serviceNames.length > 0 ? (
            <Text style={[font.muted, { marginTop: space.sm, fontSize: 13 }]} numberOfLines={1}>
              {provider.serviceNames.join(' · ')}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export function ServiceCard({ service, onPress, footer }: { service: Service; onPress?: () => void; footer?: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={service.name}
      onPress={onPress}
      style={({ pressed }) => ({ marginBottom: space.lg, borderRadius: radius.lg, boxShadow: pressed ? inset(4) : raised(6) })}
    >
      <View style={{ padding: space.lg, backgroundColor: colors.bg, borderRadius: radius.lg }}>
        <View style={{ flexDirection: 'row', gap: space.lg }}>
          <Thumb uri={service.imageUrl} />
          <View style={{ flex: 1 }}>
            <Text style={font.subheading} numberOfLines={2}>
              {service.name}
            </Text>
            <Text style={[font.muted, { marginTop: 2 }]}>
              {formatMoney(service.fee)} · {formatDuration(service.estimatedDurationMinutes)}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.sm }}>
              {!service.isActive ? <Tag icon="create-outline" label="Draft" /> : null}
              {service.supportsTokens ? <Tag icon="ticket-outline" label="Tokens" /> : null}
              {service.supportsAppointments ? <Tag icon="calendar-outline" label="Appointments" /> : null}
            </View>
          </View>
        </View>
        {footer}
      </View>
    </Pressable>
  );
}

export function TokenRow({ token, onPress }: { token: Token; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Token ${token.tokenNumber}, ${token.status}`}
      onPress={onPress}
      style={({ pressed }) => ({ marginBottom: space.lg, borderRadius: radius.lg, boxShadow: pressed ? inset(4) : raised(5) })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, backgroundColor: colors.bg, borderRadius: radius.lg }}>
        <NeuView variant="inset" depth={3} radius={radius.pill} style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 24, fontWeight: '800', color: colors.primary }}>{token.tokenNumber}</Text>
        </NeuView>
        <View style={{ flex: 1 }}>
          <Text style={font.subheading} numberOfLines={1}>
            {token.serviceName ?? 'Service'}
          </Text>
          <Text style={font.muted} numberOfLines={1}>
            {token.providerName ?? 'Provider'}
          </Text>
          <Text style={[font.muted, { fontSize: 13 }]}>{formatDateTime(token.createdAt)}</Text>
        </View>
        <StatusBadge status={token.status} />
      </View>
    </Pressable>
  );
}

export function AppointmentRow({ appointment, footer, showCustomer }: { appointment: Appointment; footer?: React.ReactNode; showCustomer?: boolean }) {
  return (
    <NeuCard style={{ marginBottom: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <NeuView variant="inset" depth={3} radius={radius.md} style={{ width: 64, paddingVertical: 10, alignItems: 'center' }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>{new Date(appointment.slotStart).toLocaleDateString([], { month: 'short', day: 'numeric' })}</Text>
          <Text style={{ fontSize: 15, fontWeight: '800', color: colors.primary }}>{formatTime(appointment.slotStart)}</Text>
        </NeuView>
        <View style={{ flex: 1 }}>
          <Text style={font.subheading} numberOfLines={1}>
            {appointment.serviceName ?? 'Service'}
          </Text>
          <Text style={font.muted} numberOfLines={1}>
            {showCustomer ? appointment.customerName : appointment.providerName}
          </Text>
          <Text style={[font.muted, { fontSize: 13 }]}>
            {formatTime(appointment.slotStart)} to {formatTime(appointment.slotEnd)}
          </Text>
        </View>
        <StatusBadge status={appointment.status} />
      </View>
      {footer}
    </NeuCard>
  );
}

export function AddressLine({ provider }: { provider: Provider }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
      <Ionicons name="location-outline" size={18} color={colors.textMuted} style={{ marginTop: 2 }} />
      <Text style={[font.body, { flex: 1 }]}>{formatAddress(provider.address)}</Text>
    </View>
  );
}

export function StatTile({ label, value, tone = colors.primary }: { label: string; value: number | string; tone?: string }) {
  return (
    <NeuView depth={5} radius={radius.lg} padding={space.lg} style={{ flex: 1, minWidth: 140 }}>
      <Text style={{ fontSize: 32, fontWeight: '800', color: tone }}>{value}</Text>
      <Text style={[font.label, { marginTop: 2 }]}>{label}</Text>
    </NeuView>
  );
}
