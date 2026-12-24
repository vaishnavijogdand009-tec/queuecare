export type Role = 'customer' | 'provider';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
}

export interface Address {
  line1?: string;
  area?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

export interface Provider {
  id: string;
  organisationName: string;
  category: string;
  description: string;
  phone: string | null;
  address: Address;
  location: { longitude: number; latitude: number } | null;
  profileImageUrl: string | null;
  isActive: boolean;
  isDiscoverable: boolean;
  serviceNames?: string[];
  distanceMeters?: number;
}

export interface Availability {
  days: number[];
  opensAt: string;
  closesAt: string;
}

export interface Service {
  id: string;
  providerId: string;
  name: string;
  description: string;
  fee: number | null;
  estimatedDurationMinutes: number | null;
  imageUrl: string | null;
  availability: Availability;
  supportsTokens: boolean;
  supportsAppointments: boolean;
  isActive: boolean;
}

export type TokenStatus = 'Waiting' | 'Called' | 'Serving' | 'Completed' | 'Cancelled' | 'No-show';

export interface Token {
  id: string;
  customerId: string;
  providerId: string;
  serviceId: string;
  queueDate: string;
  tokenNumber: number;
  status: TokenStatus;
  createdAt: string;
  providerName?: string | null;
  serviceName?: string | null;
  customerName?: string;
  position?: number | null;
  estimatedWaitMinutes?: number | null;
  nowServing?: number | null;
  waitingCount?: number;
}

export type AppointmentStatus = 'Booked' | 'Confirmed' | 'Cancelled' | 'Completed' | 'No-show';

export interface Appointment {
  id: string;
  providerId: string;
  serviceId: string;
  slotStart: string;
  slotEnd: string;
  status: AppointmentStatus;
  createdAt: string;
  providerName?: string | null;
  serviceName?: string | null;
  customerName?: string;
  customerPhone?: string | null;
}

export interface Slot {
  id: string;
  serviceId: string;
  start: string;
  end: string;
  status: 'open' | 'booked';
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  relatedEntityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; hasMore: boolean; unreadCount?: number };
}

export interface HistoryEntry {
  type: 'token' | 'appointment';
  date: string;
  item: Token | Appointment;
}

export interface Dashboard {
  queueDate: string;
  today: Record<TokenStatus, number>;
  upcomingAppointments: number;
  services: { active: number; drafts: number; missingImage: number };
  setup: { hasLocation: boolean; isActive: boolean };
}

export interface ReportSummary {
  range: { from: string; to: string };
  tokens: {
    total: number;
    byStatus: Record<string, number>;
    byService: { serviceId: string; name: string; count: number }[];
    byDay: { date: string; count: number }[];
    averageWaitMinutes: number | null;
  };
  appointments: { total: number; byStatus: Record<string, number> };
}
