import { APIRequestContext, expect, test } from '@playwright/test';
import {
  apiContext,
  apiLogin,
  createRoom,
  kyivDate,
  kyivIso,
  registerStudent,
  SEED,
  uiLogin,
} from '../support/api';

let api: APIRequestContext;
let adminToken: string;

test.beforeAll(async () => {
  api = await apiContext();
  adminToken = await apiLogin(api, SEED.admin);
});

test.afterAll(async () => {
  await api.dispose();
});

async function searchTomorrow(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Знайти' }).click();
  await expect(page.getByRole('region', { name: 'Результати пошуку' })).toBeVisible();
}

test.describe('Бронювання', () => {
  test('TC-E2E-07 @smoke: студент бронює аудиторію, бачить її в «Моїх бронюваннях» і скасовує', async ({
    page,
  }) => {
    const room = await createRoom(api, adminToken, 20);
    const student = await registerStudent(api);
    await uiLogin(page, student);

    await page.getByLabel(/Мета бронювання/).fill('Підготовка до захисту');
    await searchTomorrow(page);
    await page.getByRole('button', { name: `Забронювати ${room.number}` }).click();
    await expect(page.getByRole('status')).toHaveText(
      `Аудиторію ${room.number} (корпус E2E) заброньовано`,
    );

    await page.getByRole('link', { name: 'Мої бронювання' }).click();
    const row = page.getByRole('row', { name: new RegExp(room.number) });
    await expect(row).toContainText('10:00–11:30');
    await expect(row).toContainText('Підготовка до захисту');
    await expect(row).toContainText('активне');

    await row.getByRole('button', { name: /Скасувати/ }).click();
    await expect(row).toContainText('скасоване');
    await expect(row.getByRole('button')).toHaveCount(0);
  });

  test('TC-E2E-08: заброньована аудиторія не з’являється в пошуку на той самий час', async ({
    page,
  }) => {
    const room = await createRoom(api, adminToken, 20);
    const teacherToken = await apiLogin(api, SEED.teacher);
    const date = kyivDate(1);
    const res = await api.post('/bookings', {
      headers: { Authorization: `Bearer ${teacherToken}` },
      data: { roomId: room.id, startsAt: kyivIso(date, '10:30'), endsAt: kyivIso(date, '11:00') },
    });
    expect(res.status()).toBe(201);

    await uiLogin(page, await registerStudent(api));
    await searchTomorrow(page);
    await expect(page.getByRole('button', { name: `Забронювати ${room.number}` })).toHaveCount(0);
  });

  test('TC-E2E-09: конфлікт — слот зайняли між пошуком і бронюванням (409)', async ({ page }) => {
    const room = await createRoom(api, adminToken, 20);
    await uiLogin(page, await registerStudent(api));
    await searchTomorrow(page);
    await expect(page.getByRole('button', { name: `Забронювати ${room.number}` })).toBeVisible();

    const teacherToken = await apiLogin(api, SEED.teacher);
    const date = kyivDate(1);
    await api.post('/bookings', {
      headers: { Authorization: `Bearer ${teacherToken}` },
      data: { roomId: room.id, startsAt: kyivIso(date, '10:00'), endsAt: kyivIso(date, '11:00') },
    });

    await page.getByRole('button', { name: `Забронювати ${room.number}` }).click();
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(
      'Аудиторія вже заброньована на цей час',
    );
  });

  test('TC-E2E-10: студент не може забронювати аудиторію понад 30 місць (422)', async ({
    page,
  }) => {
    const room = await createRoom(api, adminToken, 31);
    await uiLogin(page, await registerStudent(api));
    await searchTomorrow(page);
    await page.getByRole('button', { name: `Забронювати ${room.number}` }).click();

    const alert = page.getByRole('main').getByRole('alert');
    await expect(alert).toContainText('Порушено правила бронювання');
    await expect(alert.locator('[data-code="STUDENT_ROOM_TOO_LARGE"]')).toBeVisible();
  });

  test('TC-E2E-11: бронювання поза робочими годинами відхиляється (422)', async ({ page }) => {
    const room = await createRoom(api, adminToken, 20);
    await uiLogin(page, SEED.teacher);
    await page.getByLabel('Початок').fill('20:30');
    await page.getByLabel('Кінець').fill('21:30');
    await searchTomorrow(page);
    await page.getByRole('button', { name: `Забронювати ${room.number}` }).click();
    await expect(
      page.getByRole('main').getByRole('alert').locator('[data-code="OUTSIDE_WORKING_HOURS"]'),
    ).toBeVisible();
  });
});
