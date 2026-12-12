import { expect, test } from '@playwright/test';
import { API_URL } from '../playwright.config';
import { SEED, SEED_PASSWORD, SMOKE_ADMIN, uid, uiLogin } from '../support/api';

test.describe('Автентифікація', () => {
  test('TC-E2E-01 @smoke @prod: API health і сторінка входу доступні', async ({
    page,
    request,
  }) => {
    const health = await request.get(`${API_URL}/health`);
    expect(health.ok()).toBeTruthy();
    expect(await health.json()).toMatchObject({ status: 'ok' });

    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Вхід' })).toBeVisible();
  });

  test('TC-E2E-02 @smoke @prod: адміністратор входить і бачить меню адміна', async ({ page }) => {
    await uiLogin(page, SMOKE_ADMIN.email, SMOKE_ADMIN.password);
    const nav = page.getByRole('navigation', { name: 'Головне меню' });
    await expect(nav.getByRole('link', { name: 'Аудиторії' })).toBeVisible();
    await expect(nav).toContainText('адміністратор');
  });

  test('TC-E2E-03: невірний пароль показує помилку і не пускає далі', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(SEED.teacher);
    await page.getByLabel('Пароль').fill('WrongPass1!');
    await page.getByRole('button', { name: 'Увійти' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toHaveText('Невірний email або пароль');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('TC-E2E-04: реєстрація нового студента і автоматичний вхід', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel("Ім'я та прізвище").fill('Новий Студент');
    await page.getByLabel('Email').fill(`new-${uid()}@e2e.test`);
    await page.getByLabel('Пароль', { exact: true }).fill(SEED_PASSWORD);
    await page.getByLabel('Повторіть пароль').fill(SEED_PASSWORD);
    await page.getByRole('button', { name: 'Зареєструватися' }).click();

    await expect(page).toHaveURL(/\/rooms$/);
    await expect(page.getByRole('navigation', { name: 'Головне меню' })).toContainText(
      'Новий Студент (студент)',
    );
  });

  test('TC-E2E-05: захищена сторінка без входу перенаправляє на /login', async ({ page }) => {
    await page.goto('/bookings');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('TC-E2E-06: вихід очищає сесію', async ({ page }) => {
    await uiLogin(page, SEED.teacher);
    await page.getByRole('button', { name: 'Вийти' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/bookings');
    await expect(page).toHaveURL(/\/login$/);
  });
});
