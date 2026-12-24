import * as ImagePicker from 'expo-image-picker';
import { api } from './api';

export type UploadPurpose = 'profile' | 'service';

const ALLOWED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

interface SignatureResponse {
  uploadUrl: string;
  fields: Record<string, string | number>;
  maxBytes: number;
}

export interface UploadedImage {
  publicId: string;
  url: string;
}

const guessMime = (uri: string, mime?: string | null) => {
  if (mime) return mime.toLowerCase();
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
};

// Picks an image, checks it locally for quick feedback, then uploads it straight to Cloudinary with
// short-lived signed parameters from our server. The backend independently verifies the asset
// (owner folder, format, size) before saving it, so these client checks are only a convenience.
// Returns null if the person cancels. Throws an Error with a readable message on failure.
export async function pickAndUploadImage(purpose: UploadPurpose, onProgress?: (label: string) => void): Promise<UploadedImage | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Photo access is turned off. Enable it in your phone settings to upload an image.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: purpose === 'profile' ? [1, 1] : [16, 10],
    quality: 0.8,
  });
  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const mime = guessMime(asset.uri, asset.mimeType);
  if (!ALLOWED.includes(mime)) throw new Error('Unsupported image type. Use a JPEG, PNG or WebP image.');

  onProgress?.('Preparing upload');
  const sig = await api.post<SignatureResponse>('/uploads/signature', { purpose });
  if (asset.fileSize && asset.fileSize > sig.maxBytes) {
    throw new Error(`Image is too large. The limit is ${Math.round(sig.maxBytes / 1024 / 1024)} MB.`);
  }

  const form = new FormData();
  Object.entries(sig.fields).forEach(([k, v]) => form.append(k, String(v)));
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  form.append('file', { uri: asset.uri, name: `upload.${ext}`, type: mime } as unknown as Blob);

  onProgress?.('Uploading image');
  let res: Response;
  try {
    res = await fetch(sig.uploadUrl, { method: 'POST', body: form });
  } catch {
    throw new Error('Upload failed. Check your connection and try again.');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.public_id) {
    throw new Error(json?.error?.message ?? 'The image was rejected by the storage service. Try a different image.');
  }
  return { publicId: json.public_id as string, url: json.secure_url as string };
}
