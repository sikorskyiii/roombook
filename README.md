# RoomBook

Система бронювання аудиторій університету. Об'єкт тестування курсової роботи
«Інтеграція тестування в процеси DevOps: методи та інструменти».

## Стек

- API: NestJS 11, Prisma 6, PostgreSQL 16, JWT, Swagger (`/docs`)
- Тести: Jest, fast-check, Supertest
- CI: GitHub Actions, CodeQL, Trivy, gitleaks, pnpm audit

## Запуск

```bash
pnpm install
docker compose up -d
```

API: http://localhost:3001, Swagger: http://localhost:3001/docs, health: http://localhost:3001/health

Тестові користувачі (після `pnpm --filter @roombook/api db:seed`), пароль `Password123!`:
`admin@roombook.local`, `teacher@roombook.local`, `student@roombook.local`.

## Локальна розробка

```bash
docker compose up -d db
cp apps/api/.env.example apps/api/.env
pnpm --filter @roombook/api db:migrate
pnpm --filter @roombook/api db:seed
pnpm --filter @roombook/api dev
```

## Тести

```bash
pnpm --filter @roombook/api test:cov
```

```bash
PGPASSWORD=roombook psql -h localhost -p 55432 -U roombook -c 'CREATE DATABASE roombook_test'
```

```bash
DATABASE_URL=postgresql://roombook:roombook@localhost:55432/roombook_test pnpm --filter @roombook/api db:migrate
```

```bash
pnpm --filter @roombook/api test:e2e --coverage
```

## Бізнес-правила бронювання (FR-6)

| Код                                        | Правило                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------- |
| `DURATION_TOO_SHORT` / `DURATION_TOO_LONG` | тривалість 30–240 хв                                                             |
| `OUTSIDE_WORKING_HOURS`                    | 08:00–21:00 (Europe/Kyiv), в межах одного дня                                    |
| `IN_THE_PAST` / `TOO_FAR_AHEAD`            | від зараз до +30 днів                                                            |
| `STUDENT_ROOM_TOO_LARGE`                   | студент — аудиторії місткістю ≤ 30                                               |
| `STUDENT_ACTIVE_LIMIT`                     | студент — не більше 2 активних бронювань                                         |
| HTTP 409                                   | перетин з активним бронюванням (перевірка в сервісі + exclusion constraint у БД) |

## E2E, навантаження, DAST

Тестове середовище: стек compose з вимкненим rate limiting (`docker-compose.test.yml`); саме обмеження перевіряють API-тести.

```bash
docker compose -f docker-compose.yml -f docker-compose.test.yml up -d --build --wait
```

```bash
DATABASE_URL=postgresql://roombook:roombook@localhost:55432/roombook pnpm --filter @roombook/api db:seed
```

```bash
pnpm --filter @roombook/e2e exec playwright install chromium firefox webkit
```

```bash
pnpm --filter @roombook/e2e test
```

```bash
docker run --rm --network roombook_default -v "$PWD/load:/load" -e API_URL=http://api:3001 grafana/k6:1.3.0 run /load/load.js
```

```bash
docker run --rm --network roombook_default -v "$PWD/zap:/zap/wrk:rw" ghcr.io/zaproxy/zaproxy:stable zap-api-scan.py -t http://api:3001/docs-json -f openapi -c rules-api.tsv -r reports/api-report.html
```

| Workflow      | Коли              | Що робить                                                                                      |
| ------------- | ----------------- | ---------------------------------------------------------------------------------------------- |
| `ci.yml`      | кожен PR і push   | lint, typecheck, unit, API-тести з PostgreSQL, Allure, SonarCloud, Trivy, pnpm audit, gitleaks |
| `codeql.yml`  | PR, push, щотижня | SAST (CodeQL)                                                                                  |
| `e2e.yml`     | PR і push у main  | Playwright у Chromium, Firefox, WebKit на тимчасовому стеку, Allure                            |
| `nightly.yml` | щоночі            | k6 (p95 < 500 мс, помилки < 1 %), OWASP ZAP API scan і baseline                                |

## Звітність

Усі набори тестів (jest для api і web, Playwright) пишуть результати в `allure-results/` у корені. Рівень тестів позначено міткою `epic`: API · unit, API · integration, Web · component, E2E · UI.

```bash
pnpm allure:report
```

```bash
pnpm allure:open
```

У CI звіт публікується як артефакт `allure-report` (unit + API) і `allure-report-e2e`.

Покриття для SonarCloud: `scripts/merge-lcov.mjs` об'єднує lcov з unit- і API-тестів api та компонентних тестів web в `coverage/lcov.info` зі шляхами від кореня репозиторію.

```bash
node scripts/merge-lcov.mjs
```

Аналіз SonarCloud запускається job `sonar`, якщо в репозиторії задано секрет `SONAR_TOKEN`; крок чекає на результат quality gate і падає, якщо його не пройдено.
