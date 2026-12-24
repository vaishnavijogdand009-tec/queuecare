import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { AppointmentRow, TokenRow } from '../../../components/cards';
import { Async, EmptyState } from '../../../components/states';
import { IconButton, NeuButton, NeuView, SectionTitle } from '../../../components/neu';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { CATEGORIES } from '../../../lib/config';
import { useApi } from '../../../lib/hooks';
import { href } from '../../../lib/nav';
import { useSocketEvent } from '../../../lib/socket';
import { colors, font, inset, radius, raised, space } from '../../../lib/theme';
import type { Appointment, NotificationItem, Page, Token } from '../../../lib/types';

export default function Home() {
  const { user } = useAuth();
  const router = useRouter();

  const state = useApi(async () => {
    const [tokens, appts, notes] = await Promise.all([
      api.getPage<Token>('/me/tokens', { status: 'active', limit: 5 }),
      api.getPage<Appointment>('/me/appointments', { upcoming: 'true', limit: 3 }),
      api.getPage<NotificationItem>('/me/notifications', { limit: 1 }) as Promise<Page<NotificationItem>>,
    ]);
    return { tokens: tokens.data, appts: appts.data, unread: notes.meta.unreadCount ?? 0 };
  });

  // Refresh quietly when the server pushes a token change.
  useSocketEvent('token:updated', () => state.silentReload());
  useSocketEvent('appointment:updated', () => state.silentReload());
  useSocketEvent('notification:new', () => state.silentReload());

  const goCategory = (key: string) => router.push({ pathname: '/(customer)/(tabs)/search', params: { category: key } } as never);

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={state.refresh}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.xl }}>
        <View style={{ flex: 1 }}>
          <Text style={font.muted}>Hello,</Text>
          <Text style={font.title} numberOfLines={1}>
            {user?.name.split(' ')[0]}
          </Text>
        </View>
        <View>
          <IconButton icon="notifications-outline" label="Notifications" onPress={() => router.push(href('/(customer)/notifications'))} />
          {state.data && state.data.unread > 0 ? (
            <View style={{ position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{state.data.unread > 9 ? '9+' : state.data.unread}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <Pressable accessibilityRole="search" accessibilityLabel="Search providers and services" onPress={() => router.push(href('/(customer)/(tabs)/search'))}>
        <NeuView variant="inset" depth={4} radius={radius.md} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, minHeight: 54, gap: space.sm }}>
          <Ionicons name="search-outline" size={20} color={colors.textMuted} />
          <Text style={[font.muted, { flex: 1 }]}>Search a provider or service</Text>
        </NeuView>
      </Pressable>

      <SectionTitle title="Browse by category" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.lg }}>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c.key}
            accessibilityRole="button"
            accessibilityLabel={c.label}
            onPress={() => goCategory(c.key)}
            style={({ pressed }) => ({ width: '22%', alignItems: 'center', borderRadius: radius.md, paddingVertical: space.md, backgroundColor: colors.bg, boxShadow: pressed ? inset(3) : raised(4) })}
          >
            <Ionicons name={c.icon as never} size={26} color={colors.primary} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text, marginTop: 6 }} numberOfLines={1}>
              {c.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ height: space.xl }} />
      <NeuButton title="Find providers near me" icon="navigate-outline" onPress={() => router.push(href('/(customer)/(tabs)/map'))} />

      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        <SectionTitle title="Your active tokens" />
        {state.data && state.data.tokens.length > 0 ? (
          state.data.tokens.map((t) => <TokenRow key={t.id} token={t} onPress={() => router.push(href(`/(customer)/queue/${t.id}`))} />)
        ) : (
          <EmptyState icon="ticket-outline" title="No active tokens" message="Pick a service and take a token to follow your place in the queue." />
        )}

        {state.data && state.data.appts.length > 0 ? (
          <>
            <SectionTitle title="Upcoming appointments" action="See all" onAction={() => router.push(href('/(customer)/(tabs)/activity'))} />
            {state.data.appts.map((a) => (
              <AppointmentRow key={a.id} appointment={a} />
            ))}
          </>
        ) : null}
      </Async>
    </Screen>
  );
}
