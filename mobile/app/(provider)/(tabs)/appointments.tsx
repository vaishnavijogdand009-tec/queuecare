import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Screen } from '../../../components/Screen';
import { ProviderGate } from '../../../components/provider';
import { AppointmentRow } from '../../../components/cards';
import { Async, EmptyState, InlineMessage } from '../../../components/states';
import { NeuButton, NeuCard, NeuChip, NeuInput, SectionTitle } from '../../../components/neu';
import { api, errorMessage } from '../../../lib/api';
import { dayRange, nextDays } from '../../../lib/format';
import { useApi } from '../../../lib/hooks';
import { useSocketEvent } from '../../../lib/socket';
import { colors, font, radius, raised, space } from '../../../lib/theme';
import type { Appointment, AppointmentStatus, Service, Slot } from '../../../lib/types';

const days = nextDays(7);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const ACTIONS: Record<string, { label: string; status: AppointmentStatus; danger?: boolean }[]> = {
  Booked: [
    { label: 'Confirm', status: 'Confirmed' },
    { label: 'Cancel', status: 'Cancelled', danger: true },
  ],
  Confirmed: [
    { label: 'Complete', status: 'Completed' },
    { label: 'No-show', status: 'No-show', danger: true },
    { label: 'Cancel', status: 'Cancelled', danger: true },
  ],
};

function localDate(dateKey: string, hhmm: string) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, h, min, 0, 0);
}

function Content({ providerId }: { providerId: string }) {
  const services = useApi(async () => (await api.get<Service[]>(`/providers/${providerId}/services`, { includeInactive: 'true' })).filter((s) => s.supportsAppointments), [providerId]);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [day, setDay] = useState(days[0].key);
  const [start, setStart] = useState('10:00');
  const [end, setEnd] = useState('13:00');
  const [slotMinutes, setSlotMinutes] = useState('30');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'info' } | null>(null);

  useEffect(() => {
    if (services.data && services.data.length > 0 && !services.data.some((s) => s.id === serviceId)) setServiceId(services.data[0].id);
  }, [services.data, serviceId]);

  const day$ = dayRange(day);
  const data = useApi(async () => {
    if (!serviceId) return { appointments: [] as Appointment[], slots: [] as Slot[] };
    const [appointments, slots] = await Promise.all([
      api.getPage<Appointment>(`/providers/${providerId}/appointments`, { serviceId, from: day$.from, to: day$.to, limit: 50 }),
      api.get<Slot[]>(`/providers/${providerId}/slots`, { serviceId, from: day$.from, to: day$.to }),
    ]);
    return { appointments: appointments.data, slots };
  }, [serviceId, day]);
  useSocketEvent('appointment:changed', () => data.silentReload());

  const createSlots = async () => {
    if (!serviceId) return;
    const mins = Number(slotMinutes);
    if (!TIME.test(start) || !TIME.test(end) || start >= end) return setMessage({ text: 'Use 24-hour times like 10:00, with the end after the start.', tone: 'error' });
    if (!Number.isInteger(mins) || mins < 5 || mins > 240) return setMessage({ text: 'Slot length must be between 5 and 240 minutes.', tone: 'error' });
    setBusy('slots');
    setMessage(null);
    try {
      const res = await api.post<{ requested: number; created: number }>(`/services/${serviceId}/slots`, {
        start: localDate(day, start).toISOString(),
        end: localDate(day, end).toISOString(),
        slotMinutes: mins,
      });
      setMessage({ text: res.created === res.requested ? `${res.created} slots created.` : `${res.created} new slots created. ${res.requested - res.created} already existed.`, tone: 'info' });
      data.silentReload();
    } catch (e) {
      setMessage({ text: errorMessage(e), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const change = (a: Appointment, status: AppointmentStatus, danger?: boolean) => {
    const go = async () => {
      setBusy(a.id);
      setMessage(null);
      try {
        await api.patch(`/appointments/${a.id}/status`, { status });
        data.silentReload();
      } catch (e) {
        setMessage({ text: errorMessage(e), tone: 'error' });
        data.silentReload();
      } finally {
        setBusy(null);
      }
    };
    if (danger) Alert.alert(`Mark as ${status}?`, 'The customer will be notified.', [{ text: 'Back', style: 'cancel' }, { text: status, style: 'destructive', onPress: go }]);
    else go();
  };

  const open = data.data?.slots.filter((s) => s.status === 'open').length ?? 0;
  const booked = data.data?.slots.filter((s) => s.status === 'booked').length ?? 0;

  return (
    <Async loading={services.loading} error={services.error} onRetry={services.reload}>
      {services.data && services.data.length === 0 ? (
        <EmptyState icon="calendar-outline" title="No appointment services" message="Turn on appointments for a service to create bookable slots." />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: space.sm, paddingHorizontal: 4 }} style={{ marginHorizontal: -4 }}>
            {(services.data ?? []).map((s) => (
              <NeuChip key={s.id} label={s.name} selected={serviceId === s.id} onPress={() => setServiceId(s.id)} />
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: space.sm, paddingHorizontal: 4, gap: space.md }} style={{ marginHorizontal: -4 }}>
            {days.map((d) => {
              const active = d.key === day;
              return (
                <Pressable key={d.key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setDay(d.key)} style={{ width: 58, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, backgroundColor: active ? colors.primary : colors.bg, boxShadow: raised(4) }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: active ? colors.onPrimary : colors.textMuted }}>{d.weekday}</Text>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: active ? colors.onPrimary : colors.text }}>{d.day}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <SectionTitle title="Create slots for this day" />
          {message ? <InlineMessage text={message.text} tone={message.tone} /> : null}
          <NeuCard>
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <View style={{ flex: 1 }}>
                <NeuInput label="From" value={start} onChangeText={setStart} placeholder="10:00" keyboardType="numbers-and-punctuation" />
              </View>
              <View style={{ flex: 1 }}>
                <NeuInput label="To" value={end} onChangeText={setEnd} placeholder="13:00" keyboardType="numbers-and-punctuation" />
              </View>
              <View style={{ flex: 1 }}>
                <NeuInput label="Minutes" value={slotMinutes} onChangeText={setSlotMinutes} keyboardType="number-pad" />
              </View>
            </View>
            <NeuButton title="Create slots" icon="add-circle-outline" variant="primary" loading={busy === 'slots'} onPress={createSlots} />
          </NeuCard>

          <SectionTitle title="Bookings" />
          <Text style={[font.muted, { marginBottom: space.lg }]}>{open} open slot(s), {booked} booked</Text>
          <Async loading={data.loading} error={data.error} onRetry={data.reload}>
            {data.data && data.data.appointments.length > 0 ? (
              data.data.appointments.map((a) => (
                <AppointmentRow
                  key={a.id}
                  appointment={a}
                  showCustomer
                  footer={
                    (ACTIONS[a.status] ?? []).length > 0 ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.lg }}>
                        {ACTIONS[a.status].map((x) => (
                          <NeuButton key={x.status} title={x.label} small variant={x.danger ? 'danger' : 'primary'} loading={busy === a.id} onPress={() => change(a, x.status, x.danger)} />
                        ))}
                      </View>
                    ) : null
                  }
                />
              ))
            ) : (
              <EmptyState icon="calendar-clear-outline" title="No bookings this day" />
            )}
          </Async>
        </>
      )}
    </Async>
  );
}

export default function ProviderAppointments() {
  return (
    <Screen title="Appointments">
      <ProviderGate>{(id) => <Content providerId={id} />}</ProviderGate>
    </Screen>
  );
}
