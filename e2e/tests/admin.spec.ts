import { expect, test } from '@playwright/test';
import { apiContext, registerStudent, SEED, uid, uiLogin } from '../support/api';

test.describe('Ролі та адміністрування', () => {
  test('TC-E2E-12: адміністратор додає аудиторію, дублікат відхиляється', async ({ page }) => {
    const number = `A${uid()}`.slice(0, 20);
    await uiLogin(page, SEED.admin);
    await page.getByRole('link', { name: 'Аудиторії' }).click();

    const form = page.getByRole('form', { name: 'Нова аудиторія' });
    const fill = async () => {
      await form.getByLabel('Номер').fill(number);
      await form.getByLabel('Корпус').fill('E2E-ADMIN');
      await form.getByLabel('Місткість').fill('25');
    };

    await fill();
    await form.getByLabel('Проєктор').check();
    await form.getByRole('button', { name: 'Додати' }).click();
    await expect(page.getByRole('row', { name: new RegExp(number) })).toContainText('так');

    await fill();
    await form.getByRole('button', { name: 'Додати' }).click();
    await expect(form.getByRole('alert')).toContainText('вже існує');
  });

  test('TC-E2E-13: валідація форми аудиторії на межі (місткість 501)', async ({ page }) => {
    await uiLogin(page, SEED.admin);
    await page.goto('/admin/rooms');
    const form = page.getByRole('form', { name: 'Нова аудиторія' });
    await form.getByLabel('Номер').fill('X1');
    await form.getByLabel('Корпус').fill('E2E');
    await form.getByLabel('Місткість').fill('501');
    await form.getByRole('button', { name: 'Додати' }).click();
    await expect(form.getByRole('alert')).toHaveText('Місткість: ціле число від 1 до 500');
  });

  test('TC-E2E-14: студент не має доступу до адмінки ні в UI, ні через API', async ({ page }) => {
    const api = await apiContext();
    const student = await registerStudent(api);
    await uiLogin(page, student);

    await expect(page.getByRole('link', { name: 'Аудиторії' })).toHaveCount(0);
    await page.goto('/admin/rooms');
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(
      'Недостатньо прав для перегляду цієї сторінки.',
    );

    const token = await page.evaluate(() => localStorage.getItem('roombook.token'));
    const res = await api.post('/rooms', {
      headers: { Authorization: `Bearer ${token}` },
      data: { number: 'HACK', building: 'X', capacity: 10 },
    });
    expect(res.status()).toBe(403);
    await api.dispose();
  });
});
