import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Async, EmptyState } from '../../components/states';
import { NeuButton, NeuView } from '../../components/neu';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import { href } from '../../lib/nav';
import { useSocketEvent } from '../../lib/socket';
import { colors, font, inset, radius, raised, space } from '../../lib/theme';
import type { NotificationItem } from '../../lib/types';

export default function Notifications() {
  const router = useRouter();
  const state = useApi(() => api.getPage<NotificationItem>('/me/notifications', { limit: 50 }));
  useSocketEvent('notification:new', () => state.silentReload());

  const open = async (n: NotificationItem) => {
    if (!n.readAt) {
      api.patch(`/me/notifications/${n.id}/read`).then(() => state.silentReload()).catch(() => undefined);
    }
    if (n.type === 'token' && n.relatedEntityId) router.push(href(`/(customer)/queue/${n.relatedEntityId}`));
    if (n.type === 'appointment') router.push(href('/(customer)/(tabs)/activity'));
  };

  const markAll = async () => {
    await api.post('/me/notifications/read-all').catch(() => undefined);
    state.silentReload();
  };

  const unread = state.data?.meta.unreadCount ?? 0;
  return (
    <Screen title="Notifications" back refreshing={state.refreshing} onRefresh={state.refresh}>
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        {state.data && state.data.data.length > 0 ? (
          <>
            {unread > 0 ? <NeuButton title={`Mark ${unread} as read`} small onPress={markAll} style={{ marginBottom: space.xl }} /> : null}
            {state.data.data.map((n) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                accessibilityLabel={`${n.title}. ${n.body}`}
                onPress={() => open(n)}
                style={({ pressed }) => ({ marginBottom: space.lg, borderRadius: radius.lg, boxShadow: pressed || !n.readAt ? raised(5) : inset(3) })}
              >
                <View style={{ flexDirection: 'row', gap: space.md, padding: space.lg, backgroundColor: colors.bg, borderRadius: radius.lg }}>
                  <NeuView variant="inset" depth={3} radius={radius.pill} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={n.type === 'token' ? 'ticket-outline' : 'calendar-outline'} size={20} color={n.readAt ? colors.disabled : colors.primary} />
                  </NeuView>
                  <View style={{ flex: 1 }}>
                    <Text style={[font.subheading, !n.readAt ? null : { color: colors.textMuted }]}>{n.title}</Text>
                    <Text style={font.muted}>{n.body}</Text>
                    <Text style={[font.muted, { fontSize: 12, marginTop: 4 }]}>{formatDateTime(n.createdAt)}</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </>
        ) : (
          <EmptyState icon="notifications-outline" title="No notifications" message="Updates about your tokens and appointments will show up here." />
        )}
      </Async>
    </Screen>
  );
}
