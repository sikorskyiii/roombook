import { APIRequestContext, expect, Page, request } from '@playwright/test';
import { API_URL } from '../playwright.config';

export const SEED_PASSWORD = 'Password123!';
export const SEED = {
  admin: 'admin@roombook.local',
  teacher: 'teacher@roombook.local',
};

// На проді немає сиду: smoke входить під службовим адміністратором із GitHub Secrets
export const SMOKE_ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? SEED.admin,
  password: process.env.E2E_ADMIN_PASSWORD ?? SEED_PASSWORD,
};

const TZ = 'Europe/Kyiv';

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function kyivDate(daysAhead: number, now = new Date()): string {
  const d = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
}

export function kyivIso(date: string, time: string): string {
  const probe = new Date(`${date}T12:00:00Z`);
  const offset =
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' })
      .formatToParts(probe)
      .find((p) => p.type === 'timeZoneName')
      ?.value.replace('GMT', '') || '+00:00';
  return new Date(`${date}T${time}:00${offset}`).toISOString();
}

export async function apiContext(): Promise<APIRequestContext> {
  return request.newContext({ baseURL: API_URL });
}

export async function apiLogin(api: APIRequestContext, email: string, password = SEED_PASSWORD) {
  const res = await api.post('/auth/login', { data: { email, password } });
  expect(res.status(), `login ${email}`).toBe(200);
  return (await res.json()).accessToken as string;
}

export async function registerStudent(api: APIRequestContext) {
  const email = `student-${uid()}@e2e.test`;
  const res = await api.post('/auth/register', {
    data: { email, password: SEED_PASSWORD, fullName: 'E2E Студент' },
  });
  expect(res.status()).toBe(201);
  return email;
}

export async function createRoom(
  api: APIRequestContext,
  adminToken: string,
  capacity: number,
  hasProjector = false,
) {
  const number = `E${uid()}`.slice(0, 20);
  const res = await api.post('/rooms', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { number, building: 'E2E', capacity, hasProjector },
  });
  expect(res.status()).toBe(201);
  return (await res.json()) as { id: number; number: string };
}

export async function uiLogin(page: Page, email: string, password = SEED_PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Увійти' }).click();
  await expect(page).toHaveURL(/\/rooms$/);
}
