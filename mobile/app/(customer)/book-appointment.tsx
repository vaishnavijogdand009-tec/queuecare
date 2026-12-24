import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { Async, EmptyState, InlineMessage, Loading } from '../../components/states';
import { NeuButton, NeuCard, NeuChip, NeuView } from '../../components/neu';
import { api, ApiError, errorMessage } from '../../lib/api';
import { dayRange, formatTime, nextDays, randomKey } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import { href } from '../../lib/nav';
import { colors, font, radius, raised, space } from '../../lib/theme';
import type { Appointment, Provider, Service, Slot } from '../../lib/types';

const days = nextDays(7);

export default function BookAppointment() {
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const router = useRouter();
  const state = useApi(() => api.get<{ service: Service; provider: Provider }>(`/services/${serviceId}`), [serviceId]);
  const [day, setDay] = useState(days[0].key);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef(randomKey());

  const loadSlots = useCallback(async () => {
    setSlotsLoading(true);
    setSelected(null);
    try {
      const { from, to } = dayRange(day);
      setSlots(await api.get<Slot[]>(`/services/${serviceId}/slots`, { from, to }));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSlotsLoading(false);
    }
  }, [day, serviceId]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const confirm = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await api.post<Appointment>('/appointments', { serviceId, slotId: selected, idempotencyKey: idempotencyKey.current });
      Alert.alert('Appointment booked', 'You can see it under Activity.');
      router.replace(href('/(customer)/(tabs)/activity'));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'SLOT_UNAVAILABLE') {
        // Someone else took it first. Refresh so the person can pick another slot.
        idempotencyKey.current = randomKey();
        setError('That slot was just taken. Please choose another one.');
        loadSlots();
      } else {
        setError(errorMessage(e));
      }
    } finally {
      setBusy(false);
    }
  };

  const s = state.data?.service;
  return (
    <Screen
      title="Book appointment"
      subtitle={s ? `${s.name} · ${state.data?.provider.organisationName}` : undefined}
      back
      footer={<NeuButton title="Confirm appointment" icon="calendar" variant="primary" disabled={!selected} loading={busy} onPress={confirm} />}
    >
      <Async loading={state.loading} error={state.error} onRetry={state.reload}>
        <Text style={[font.label, { marginBottom: space.md }]}>Choose a day</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: space.sm, paddingHorizontal: 4, gap: space.md }} style={{ marginHorizontal: -4, marginBottom: space.lg }}>
          {days.map((d) => {
            const active = d.key === day;
            return (
              <Pressable
                key={d.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${d.weekday} ${d.day} ${d.month}`}
                onPress={() => setDay(d.key)}
                style={{ width: 62, alignItems: 'center', paddingVertical: 12, borderRadius: radius.md, backgroundColor: active ? colors.primary : colors.bg, boxShadow: raised(4) }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.onPrimary : colors.textMuted }}>{d.weekday}</Text>
                <Text style={{ fontSize: 20, fontWeight: '800', color: active ? colors.onPrimary : colors.text }}>{d.day}</Text>
                <Text style={{ fontSize: 11, color: active ? colors.onPrimary : colors.textMuted }}>{d.month}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <InlineMessage text={error} />
        <Text style={[font.label, { marginBottom: space.md }]}>Available times</Text>
        {slotsLoading ? (
          <Loading label="Loading times" />
        ) : slots.length === 0 ? (
          <EmptyState icon="calendar-outline" title="No times left this day" message="Try another day." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {slots.map((slot) => (
              <NeuChip key={slot.id} label={formatTime(slot.start)} selected={selected === slot.id} onPress={() => setSelected(slot.id)} />
            ))}
          </View>
        )}
        {selected ? (
          <NeuView variant="inset" depth={3} radius={radius.md} padding={space.md} style={{ marginTop: space.lg }}>
            <Text style={font.muted}>Selected: {formatTime(slots.find((x) => x.id === selected)?.start ?? '')} to {formatTime(slots.find((x) => x.id === selected)?.end ?? '')}</Text>
          </NeuView>
        ) : null}
        <View style={{ height: space.xl }} />
        <NeuCard>
          <Text style={font.muted}>You can cancel from the Activity tab until a couple of hours before the start time.</Text>
        </NeuCard>
      </Async>
    </Screen>
  );
}
