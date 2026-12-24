import { API_URL } from './config';
import type { Page } from './types';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: { path: string; message: string }[];
  constructor(status: number, code: string, message: string, details?: { path: string; message: string }[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  unauthorizedHandler = fn;
};

type Query = Record<string, string | number | boolean | undefined | null>;

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  auth?: boolean;
}

const buildUrl = (path: string, query?: Query) => {
  const params = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${API_URL}/api${path}${params ? `?${params}` : ''}`;
};

async function request<T>(path: string, opts: Options = {}): Promise<{ data: T; meta?: Page<unknown>['meta'] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken && opts.auth !== false ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    if (!res.ok) {
      const err = json?.error;
      if (res.status === 401 && authToken && err?.code === 'INVALID_TOKEN') unauthorizedHandler?.();
      throw new ApiError(res.status, err?.code ?? 'REQUEST_FAILED', err?.message ?? 'Request failed', err?.details);
    }
    return { data: json?.data as T, meta: json?.meta };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if ((e as Error).name === 'AbortError') {
      throw new ApiError(0, 'TIMEOUT', 'The server took too long to respond. Check your connection and try again.');
    }
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  get: async <T>(path: string, query?: Query) => (await request<T>(path, { query })).data,
  getPage: async <T>(path: string, query?: Query) => {
    const r = await request<T[]>(path, { query });
    return { data: r.data, meta: r.meta } as Page<T>;
  },
  post: async <T>(path: string, body?: unknown, auth = true) => (await request<T>(path, { method: 'POST', body: body ?? {}, auth })).data,
  patch: async <T>(path: string, body?: unknown) => (await request<T>(path, { method: 'PATCH', body: body ?? {} })).data,
  del: async <T>(path: string) => (await request<T>(path, { method: 'DELETE' })).data,
};

export const errorMessage = (e: unknown) =>
  e instanceof ApiError
    ? e.details?.length
      ? `${e.message}: ${e.details.map((d) => d.message).join(', ')}`
      : e.message
    : 'Something went wrong. Please try again.';
