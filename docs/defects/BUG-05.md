---
title: '[BUG-05] Web-застосунок не надсилає заголовки безпеки (X-Frame-Options, X-Content-Type-Options, CSP, Permissions-Policy)'
labels: bug,security,web,severity:major,priority:P2,found-by:dast
fix: 8e5d8c9
---

**Серйозність:** Major · **Пріоритет:** P2 · **Де виявлено:** DAST (OWASP ZAP baseline) на локальному compose-стеку
**Середовище:** `docker compose -f docker-compose.yml -f docker-compose.test.yml up`, web на :3000; коміт dd4ff9f

### Кроки відтворення

1. Підняти стек і виконати `curl -sI http://localhost:3000/login`.
2. Або запустити ZAP baseline з правилами `zap/rules-web.tsv`.

### Очікуваний результат

У відповіді є `X-Frame-Options`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy`, `Permissions-Policy`; ZAP не видає FAIL.

### Фактичний результат

Заголовків немає. ZAP: FAIL за правилами 10020 (Anti-clickjacking), 10021 (X-Content-Type-Options), 10038 (CSP), 10063 (Permissions-Policy). Сторінки можна вбудувати в iframe (clickjacking).

### Виправлення

`headers()` у `apps/web/next.config.ts`: CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP. Коміт https://github.com/sikorskyiii/roombook/commit/8e5d8c9.
Залишковий ризик `'unsafe-inline'` у `script-src` винесено в BUG-09.
