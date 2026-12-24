import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { Async, InlineMessage } from '../../../components/states';
import { NeuButton, NeuChip, NeuInput, NeuSwitch } from '../../../components/neu';
import { api, errorMessage } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { WEEKDAY_LABELS } from '../../../lib/format';
import { useApi } from '../../../lib/hooks';
import { href } from '../../../lib/nav';
import { font, space } from '../../../lib/theme';
import type { Provider, Service } from '../../../lib/types';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function ServiceForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const router = useRouter();
  const { provider } = useAuth();
  const existing = useApi(() => (isNew ? Promise.resolve(null) : api.get<{ service: Service; provider: Provider }>(`/services/${id}`)), [id]);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fee, setFee] = useState('');
  const [duration, setDuration] = useState('');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [opensAt, setOpensAt] = useState('09:00');
  const [closesAt, setClosesAt] = useState('18:00');
  const [tokens, setTokens] = useState(true);
  const [appointments, setAppointments] = useState(false);
  const [active, setActive] = useState(false);
  const [hasImage, setHasImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const s = existing.data?.service;
    if (!s) return;
    setName(s.name);
    setDescription(s.description);
    setFee(s.fee === null ? '' : String(s.fee));
    setDuration(s.estimatedDurationMinutes ? String(s.estimatedDurationMinutes) : '');
    setDays(s.availability.days ?? []);
    setOpensAt(s.availability.opensAt ?? '09:00');
    setClosesAt(s.availability.closesAt ?? '18:00');
    setTokens(s.supportsTokens);
    setAppointments(s.supportsAppointments);
    setActive(s.isActive);
    setHasImage(!!s.imageUrl);
  }, [existing.data]);

  const toggleDay = (d: number) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));

  const save = async () => {
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = 'Enter a service name.';
    if (fee.trim() && (isNaN(Number(fee)) || Number(fee) < 0)) errors.fee = 'Enter a valid fee, or leave it empty.';
    if (duration.trim() && (!/^\d+$/.test(duration) || Number(duration) < 1 || Number(duration) > 1440)) errors.duration = 'Enter whole minutes between 1 and 1440.';
    if (!TIME.test(opensAt) || !TIME.test(closesAt)) errors.hours = 'Use 24-hour times like 09:00.';
    else if (opensAt >= closesAt) errors.hours = 'Closing time must be after opening time.';
    if (!tokens && !appointments) errors.mode = 'Turn on tokens, appointments or both.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    const body = {
      name: name.trim(),
      description: description.trim() || undefined,
      fee: fee.trim() ? Number(fee) : undefined,
      estimatedDurationMinutes: duration.trim() ? Number(duration) : undefined,
      availability: { days, opensAt, closesAt },
      supportsTokens: tokens,
      supportsAppointments: appointments,
    };
    setBusy(true);
    setError(null);
    try {
      if (isNew) {
        if (!provider) throw new Error('Create your organisation profile first.');
        const created = await api.post<Service>(`/providers/${provider.id}/services`, body);
        router.replace(href(`/(provider)/service-image/${created.id}`));
      } else {
        await api.patch(`/services/${id}`, { ...body, isActive: active });
        router.back();
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert('Delete this service?', 'Services with past bookings are deactivated instead of deleted.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.del(`/services/${id}`);
            router.back();
          } catch (e) {
            setError(errorMessage(e));
          }
        },
      },
    ]);

  return (
    <Screen title={isNew ? 'New service' : 'Edit service'} back>
      <Async loading={!isNew && existing.loading} error={existing.error} onRetry={existing.reload}>
        <InlineMessage text={error} />
        <NeuInput label="Service name" value={name} onChangeText={setName} error={fieldErrors.name} placeholder="e.g. General consultation" />
        <NeuInput label="Description (optional)" value={description} onChangeText={setDescription} multiline style={{ minHeight: 64 }} />
        <NeuInput label="Fee (optional)" value={fee} onChangeText={setFee} keyboardType="decimal-pad" error={fieldErrors.fee} />
        <NeuInput label="Typical duration in minutes (optional)" value={duration} onChangeText={setDuration} keyboardType="number-pad" error={fieldErrors.duration} hint="Used to estimate waiting times. Leave empty to hide estimates." />

        <Text style={[font.label, { marginBottom: space.md, marginLeft: 4 }]}>Open on</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {WEEKDAY_LABELS.map((label, d) => (
            <NeuChip key={label} label={label} selected={days.includes(d)} onPress={() => toggleDay(d)} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.sm }}>
          <View style={{ flex: 1 }}>
            <NeuInput label="Opens" value={opensAt} onChangeText={setOpensAt} placeholder="09:00" keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1 }}>
            <NeuInput label="Closes" value={closesAt} onChangeText={setClosesAt} placeholder="18:00" keyboardType="numbers-and-punctuation" />
          </View>
        </View>
        {fieldErrors.hours ? <InlineMessage text={fieldErrors.hours} /> : null}

        <View style={{ gap: space.lg, marginVertical: space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={font.body}>Accept tokens (walk-in queue)</Text>
            <NeuSwitch label="Accept tokens" value={tokens} onValueChange={setTokens} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={font.body}>Accept appointments</Text>
            <NeuSwitch label="Accept appointments" value={appointments} onValueChange={setAppointments} />
          </View>
          {!isNew ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={font.body}>Published</Text>
                <NeuSwitch label="Published" value={active} onValueChange={setActive} disabled={!hasImage} />
              </View>
              {!hasImage ? <Text style={[font.muted, { fontSize: 13, marginTop: 4 }]}>Add an image to publish this service.</Text> : null}
            </View>
          ) : null}
        </View>
        {fieldErrors.mode ? <InlineMessage text={fieldErrors.mode} /> : null}

        <NeuButton title={isNew ? 'Save and add image' : 'Save changes'} variant="primary" loading={busy} onPress={save} />
        {!isNew ? (
          <View style={{ gap: space.lg, marginTop: space.lg }}>
            <NeuButton title={hasImage ? 'Change image' : 'Add image'} icon="image-outline" onPress={() => router.push(href(`/(provider)/service-image/${id}`))} />
            <NeuButton title="Delete service" icon="trash-outline" variant="danger" onPress={remove} />
          </View>
        ) : null}
      </Async>
    </Screen>
  );
}
