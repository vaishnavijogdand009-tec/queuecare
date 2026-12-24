import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { ImageUploadBox } from '../../components/ImageUploadBox';
import { InlineMessage } from '../../components/states';
import { NeuButton, NeuChip, NeuInput } from '../../components/neu';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { CATEGORIES } from '../../lib/config';
import { href } from '../../lib/nav';
import { font, space } from '../../lib/theme';
import type { Provider } from '../../lib/types';

export default function ProfileSetup() {
  const { provider, setProvider } = useAuth();
  const router = useRouter();
  const editing = !!provider;
  const [name, setName] = useState(provider?.organisationName ?? '');
  const [category, setCategory] = useState(provider?.category ?? '');
  const [description, setDescription] = useState(provider?.description ?? '');
  const [phone, setPhone] = useState(provider?.phone ?? '');
  const [line1, setLine1] = useState(provider?.address?.line1 ?? '');
  const [area, setArea] = useState(provider?.address?.area ?? '');
  const [city, setCity] = useState(provider?.address?.city ?? '');
  const [state, setState] = useState(provider?.address?.state ?? '');
  const [postalCode, setPostalCode] = useState(provider?.address?.postalCode ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Enter your organisation name.';
    if (!category) e.category = 'Choose a category.';
    if (!line1.trim()) e.line1 = 'Enter the street address.';
    if (!city.trim()) e.city = 'Enter the city.';
    setErrors(e);
    if (Object.keys(e).length) return;

    const body = {
      organisationName: name.trim(),
      category,
      description: description.trim() || undefined,
      phone: phone.trim() || undefined,
      address: { line1: line1.trim(), area: area.trim() || undefined, city: city.trim(), state: state.trim() || undefined, postalCode: postalCode.trim() || undefined },
    };
    setBusy(true);
    setError(null);
    try {
      if (provider) {
        setProvider(await api.patch<Provider>(`/providers/${provider.id}`, body));
        router.back();
      } else {
        setProvider(await api.post<Provider>('/providers', body));
        // Location is the next required step for being discoverable.
        router.replace(href('/(provider)/location-setup'));
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={editing ? 'Organisation profile' : 'Set up your organisation'} back={editing}>
      <InlineMessage text={error} />
      <NeuInput label="Organisation name" value={name} onChangeText={setName} error={errors.name} />
      <Text style={[font.label, { marginBottom: space.md, marginLeft: 4 }]}>Category</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {CATEGORIES.map((c) => (
          <NeuChip key={c.key} label={c.label} selected={category === c.key} onPress={() => setCategory(c.key)} />
        ))}
      </View>
      {errors.category ? <InlineMessage text={errors.category} /> : null}
      <View style={{ height: space.md }} />
      <NeuInput label="About (optional)" value={description} onChangeText={setDescription} multiline style={{ minHeight: 64 }} />
      <NeuInput label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <NeuInput label="Street address" value={line1} onChangeText={setLine1} error={errors.line1} />
      <NeuInput label="Area (optional)" value={area} onChangeText={setArea} />
      <NeuInput label="City" value={city} onChangeText={setCity} error={errors.city} />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <NeuInput label="State" value={state} onChangeText={setState} />
        </View>
        <View style={{ flex: 1 }}>
          <NeuInput label="Postal code" value={postalCode} onChangeText={setPostalCode} keyboardType="number-pad" />
        </View>
      </View>
      <NeuButton title={editing ? 'Save changes' : 'Save and set location'} variant="primary" loading={busy} onPress={save} />

      {editing && provider ? (
        <View style={{ marginTop: space.xxl }}>
          <Text style={[font.heading, { marginBottom: space.lg }]}>Profile photo</Text>
          <ImageUploadBox
            purpose="profile"
            currentUrl={provider.profileImageUrl}
            height={160}
            onUploaded={async (publicId) => {
              setProvider(await api.patch<Provider>(`/providers/${provider.id}`, { profileImagePublicId: publicId }));
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}
