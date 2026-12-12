# Розгортання і shift-right тестування

Прод: **Render** (два image-backed Web Services на тарифі Free) + **Neon** (PostgreSQL 16, Free).

## Чому Render + Neon

- Render розгортає готовий образ за тегом через REST API
  (`POST /v1/services/{id}/deploys` з `imageUrl`). Тому на прод потрапляє саме той образ,
  який зібрав CI і просканував Trivy, а відкат зводиться до розгортання попереднього тегу.
- Перед перемиканням трафіку Render чекає health check (2xx/3xx за 5 с). Образ, який не
  піднявся, на прод не потрапляє взагалі. Post-deploy smoke ловить дефекти, які health check
  пропускає.
- Безкоштовний Postgres від Render видаляється через 30 днів. Безкоштовний тариф Neon
  постійний (1 ГБ, 100 CU-годин на місяць) і засинає через 5 хв простою.
- Обмеження: Free-сервіс Render засинає після 15 хв без трафіку, а холодний старт триває
  близько хвилини. На workspace дається 750 інстанс-годин на місяць. Тому `deploy.yml` спершу
  прогріває сервіси, а моніторинг відокремлює холодний старт від справжньої відмови.

## Потік

```
push у main → CI (lint, unit, API e2e, Sonar, audit, gitleaks, build + Trivy)
  → publish: ті самі образи → ghcr.io/<owner>/roombook-{api,web}:<sha>
  → Deploy (workflow_run): migrate deploy → deploy api, web → прогрів → smoke
       └─ smoke впав → розгортання попередніх образів → перевірка /health → прогін червоний
```

Відкат повертає лише образи. Міграції мають бути зворотно сумісними (expand → contract),
щоб попередня версія застосунку працювала з новою схемою.

## Одноразове налаштування

1. **Neon**: створити проєкт (Postgres 16, регіон EU). Скопіювати **direct** connection
   string (без `-pooler`). Він потрібен і застосунку, і для `prisma migrate deploy`.
2. **Перший прогін CI на main** після merge публікує образи в GHCR. Якщо пакети приватні,
   створити PAT (classic) зі scope `read:packages` для Render.
3. **Render → New → Web Service → Existing image**:
   - `roombook-api`: образ `ghcr.io/<owner>/roombook-api:<sha>`, тариф Free,
     Health Check Path `/health`. Змінні: `DATABASE_URL` (Neon direct), `JWT_SECRET`
     (випадковий, ≥ 32 символи), `JWT_EXPIRES_IN=1h`, `APP_TIMEZONE=Europe/Kyiv`,
     `WEB_ORIGIN=https://<web>.onrender.com`.
   - `roombook-web`: образ `ghcr.io/<owner>/roombook-web:<sha>`, тариф Free,
     Health Check Path `/login`.
   - Render → Account Settings → API Keys: створити ключ.
4. **GitHub → Settings → Secrets and variables → Actions**:
   - Secrets: `RENDER_API_KEY`, `PROD_DATABASE_URL`, `SMOKE_ADMIN_EMAIL`, `SMOKE_ADMIN_PASSWORD`.
   - Variables: `RENDER_API_SERVICE_ID`, `RENDER_WEB_SERVICE_ID` (`srv-…`),
     `PROD_API_URL`, `PROD_WEB_URL` (без кінцевого `/`).
   - Environment `production` (створюється автоматично під час першого розгортання).
5. Перезапустити CI на main. Web-образ збереться з `PROD_API_URL`, після чого Deploy
   розгорне його автоматично.

Поки `RENDER_API_SERVICE_ID` не задано, job Deploy пропускається.

## Ручне розгортання і демонстрація відкату

`Actions → Deploy → Run workflow`, параметр `sha`. Workflow перевіряє, що для цього коміту
є успішний прогін CI, тобто образи пройшли всі quality gates. Для гілки без merge спершу
запускається `Actions → CI → Run workflow` на ній: CI публікує образи і для ручного запуску.
