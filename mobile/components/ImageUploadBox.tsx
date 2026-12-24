import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radius, space } from '../lib/theme';
import { pickAndUploadImage, UploadPurpose } from '../lib/upload';
import { NeuButton, NeuView } from './neu';
import { InlineMessage } from './states';

interface Props {
  purpose: UploadPurpose;
  currentUrl?: string | null;
  // Called with the Cloudinary public ID after a successful upload. Must save it to the backend.
  onUploaded: (publicId: string) => Promise<void>;
  height?: number;
  label?: string;
}

export function ImageUploadBox({ purpose, currentUrl, onUploaded, height = 180, label }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const shown = preview ?? currentUrl ?? null;

  const choose = async () => {
    setError(null);
    try {
      const uploaded = await pickAndUploadImage(purpose, setBusy);
      if (!uploaded) {
        setBusy(null);
        return;
      }
      setBusy('Saving image');
      await onUploaded(uploaded.publicId);
      setPreview(uploaded.url);
    } catch (e) {
      setError((e as Error).message || 'Upload failed. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <View>
      <NeuView variant="inset" depth={5} radius={radius.lg} style={{ height, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {shown ? (
          <Image source={{ uri: shown }} style={{ width: '100%', height }} resizeMode="cover" accessibilityLabel="Selected image preview" />
        ) : (
          <View style={{ alignItems: 'center', paddingHorizontal: space.xl }}>
            <Ionicons name="image-outline" size={40} color={colors.disabled} />
            <Text style={[font.muted, { marginTop: space.sm, textAlign: 'center' }]}>{label ?? 'No image yet'}</Text>
          </View>
        )}
      </NeuView>
      <View style={{ height: space.lg }} />
      <InlineMessage text={error} />
      <NeuButton
        title={busy ?? (shown ? 'Replace image' : 'Choose image')}
        icon="cloud-upload-outline"
        loading={!!busy}
        onPress={choose}
      />
      <Text style={[font.muted, { fontSize: 12, marginTop: space.sm, textAlign: 'center' }]}>JPEG, PNG or WebP, up to 5 MB</Text>
    </View>
  );
}
