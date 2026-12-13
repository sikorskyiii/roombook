---
title: '[BUG-14] Після розгортання c9ad0d2 вхід на проді не працює: браузер звертається до localhost:3001'
labels: bug,ci,web,severity:critical,priority:P1,found-by:e2e
fix: f704b79
---

**Серйозність:** Critical · **Пріоритет:** P1 · **Де виявлено:** post-deploy smoke (Playwright `@prod`, TC-E2E-02) одразу після розгортання (shift-right)
**Середовище:** прод: Render Free + Neon Free (Frankfurt), https://roombook-web.onrender.com; прогін [49047457803](https://github.com/sikorskyiii/roombook/actions/runs/49047457803) (спроба 2, `c9ad0d2`)

### Кроки відтворення

1. Розгорнути образи `roombook-{api,web}:c9ad0d2` через workflow «Deploy».
2. Одразу після того, як Render виставить розгортанням статус `live`, відкрити `/login` і ввійти як адміністратор (TC-E2E-02).

### Очікуваний результат

Вхід успішний, відкривається сторінка з меню адміністратора.

### Фактичний результат

TC-E2E-02 падає і з першої спроби, і з повторної: браузер надсилає `POST http://localhost:3001/auth/login`. Бандл і CSP, які він отримав, містили `localhost:3001` замість `PROD_API_URL`. TC-E2E-01 (`/health` і сторінка входу) пройшов, тож самі HTTP-перевірки доступності цього дефекту не бачать.

Workflow автоматично відкотив прод на попередні образи, і вхід знову запрацював. Тобто дефект пробув на проді лише кілька хвилин, поки йшли smoke і відкат.

Причину остаточно не встановлено. Після повного розпакування образ `roombook-web:c9ad0d2` у GHCR містить правильну адресу API. Найімовірніше, Render ще віддавав трафік попередньому екземпляру, зібраному з `localhost`, хоча нове розгортання вже мало статус `live`. Тобто smoke перевіряв не ту версію, яку щойно розгорнули.

### Виправлення

- Перевірка версії перед smoke. API і web віддають заголовок `X-Release` із SHA образу. Deploy опитує `/health` і `/login`, доки `X-Release` не дорівнюватиме SHA розгортання, і лише тоді запускає smoke. Якщо версія так і не з'явилась, спрацьовує відкат. Коміти https://github.com/sikorskyiii/roombook/commit/a8027c2 і https://github.com/sikorskyiii/roombook/commit/f704b79, PR https://github.com/sikorskyiii/roombook/pull/22. Регресійний тест TC-API-31.
- Shift-left для того самого класу дефектів. CI перевіряє, що зібраний web-образ містить `vars.PROD_API_URL` і не має `localhost:3001` у CSP; якщо перевірка не проходить, образ не публікується. Коміт https://github.com/sikorskyiii/roombook/commit/48dc5f9, PR https://github.com/sikorskyiii/roombook/pull/21.

Перевірено:

- Наступні розгортання з перевіркою версії пройшли: [49050315926](https://github.com/sikorskyiii/roombook/actions/runs/49050315926) (`66696ff`), [49051639048](https://github.com/sikorskyiii/roombook/actions/runs/49051639048) (`58203f5`), [49091410050](https://github.com/sikorskyiii/roombook/actions/runs/49091410050) (`8c91fd5`).
- Демо-прогін [49091436993](https://github.com/sikorskyiii/roombook/actions/runs/49091436993) з навмисним дефектом (гілка `demo/rollback-mixed-content`, схема API `http:` замість `https:`). Перевірка `X-Release` підтвердила нову версію, TC-E2E-02 упав, відкат повернув прод на `8c91fd5`.
