export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const CURRENCY = process.env.EXPO_PUBLIC_CURRENCY ?? '₹';
export const DEFAULT_REGION = {
  latitude: parseFloat(process.env.EXPO_PUBLIC_DEFAULT_LAT ?? '28.6139'),
  longitude: parseFloat(process.env.EXPO_PUBLIC_DEFAULT_LNG ?? '77.2090'),
};

export const CATEGORIES = [
  { key: 'hospital', label: 'Hospitals', icon: 'medkit-outline' },
  { key: 'clinic', label: 'Clinics', icon: 'fitness-outline' },
  { key: 'bank', label: 'Banks', icon: 'card-outline' },
  { key: 'college', label: 'Colleges', icon: 'school-outline' },
  { key: 'government', label: 'Government', icon: 'business-outline' },
  { key: 'salon', label: 'Salons', icon: 'cut-outline' },
  { key: 'repair', label: 'Repair', icon: 'construct-outline' },
  { key: 'other', label: 'Other', icon: 'apps-outline' },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]['key'];
export const categoryLabel = (key: string) => CATEGORIES.find((c) => c.key === key)?.label ?? 'Other';
export const categorySingular = (key: string) => categoryLabel(key).replace(/s$/, '');
