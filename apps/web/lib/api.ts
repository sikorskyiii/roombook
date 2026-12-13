import type {
  AvailabilityQuery,
  Booking,
  BookingInput,
  Room,
  RoomInput,
  User,
  Violation,
} from './types';

// DEMO (розділ 4.5): навмисний дефект для демонстрації автоматичного відкату. НЕ МЕРДЖИТИ.
// Схема примусово змінюється на http:. Локально й у CI (http://localhost) нічого не змінюється,
// а на HTTPS-проді браузер блокує запити як mixed content — вхід ламається, smoke падає.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001').replace(
  /^https:/,
  'http:',
);
const TOKEN_KEY = 'roombook.token';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly violations: Violation[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const tokenStore = {
  get: () => (typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_KEY)),
  set: (token: string) => window.localStorage.setItem(TOKEN_KEY, token),
  clear: () => window.localStorage.removeItem(TOKEN_KEY),
};

type Query = Record<string, string | number | boolean | undefined>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(path, API_URL);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }

  const token = tokenStore.get();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Сервер недоступний. Спробуйте пізніше.');
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && token) tokenStore.clear();
    const raw = data?.message;
    const message = Array.isArray(raw) ? raw.join('; ') : (raw ?? `Помилка ${res.status}`);
    throw new ApiError(res.status, message, data?.violations ?? []);
  }
  return data as T;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ accessToken: string; user: User }>('/auth/login', {
        method: 'POST',
        body: { email, password },
      }),
    register: (fullName: string, email: string, password: string) =>
      request<User>('/auth/register', { method: 'POST', body: { fullName, email, password } }),
    me: () => request<User>('/users/me'),
  },
  rooms: {
    list: () => request<Room[]>('/rooms'),
    available: (query: AvailabilityQuery) =>
      request<Room[]>('/rooms/available', { query: { ...query } }),
    create: (input: RoomInput) => request<Room>('/rooms', { method: 'POST', body: input }),
    remove: (id: number) => request<void>(`/rooms/${id}`, { method: 'DELETE' }),
  },
  bookings: {
    mine: () => request<Booking[]>('/bookings/my'),
    create: (input: BookingInput) => request<Booking>('/bookings', { method: 'POST', body: input }),
    cancel: (id: number) => request<Booking>(`/bookings/${id}`, { method: 'DELETE' }),
  },
};
