import { CURRENCY } from './config';
import type { Address } from './types';

export const formatDistance = (meters?: number) => {
  if (meters === undefined) return '';
  return meters < 1000 ? `${Math.round(meters)} m away` : `${(meters / 1000).toFixed(1)} km away`;
};

export const formatMoney = (fee: number | null | undefined) =>
  fee === null || fee === undefined ? 'Fee not listed' : fee === 0 ? 'Free' : `${CURRENCY}${fee}`;

export const formatDuration = (mins: number | null | undefined) => (mins ? `${mins} min` : 'Not listed');

export const formatAddress = (a?: Address) =>
  [a?.line1, a?.area, a?.city, a?.postalCode].filter(Boolean).join(', ') || 'Address not provided';

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });

export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;

export const pad = (n: number) => String(n).padStart(2, '0');

// Local calendar day as YYYY-MM-DD (not UTC), used for date pickers.
export const toLocalDateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const dayRange = (dateKey: string) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const from = new Date(y, m - 1, d, 0, 0, 0, 0);
  const to = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
  return { from: from.toISOString(), to: to.toISOString() };
};

export const nextDays = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      key: toLocalDateKey(d),
      weekday: d.toLocaleDateString([], { weekday: 'short' }),
      day: d.getDate(),
      month: d.toLocaleDateString([], { month: 'short' }),
    };
  });

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const describeAvailability = (a?: { days: number[]; opensAt: string; closesAt: string }) => {
  if (!a) return 'Hours not listed';
  const days = a.days.length === 7 ? 'Every day' : a.days.length === 0 ? 'No days set' : a.days.map((d) => WEEKDAY_LABELS[d]).join(', ');
  return `${days}, ${a.opensAt} to ${a.closesAt}`;
};

export const randomKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
