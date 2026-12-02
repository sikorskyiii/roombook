---
title: '[BUG-04] .dockerignore не виключає вкладені apps/*/node_modules і .next'
labels: bug,docker,severity:minor,priority:P3,found-by:manual
fix: 4660572
---

**Серйозність:** Minor · **Пріоритет:** P3 · **Де виявлено:** ручна перевірка під час збирання образу web
**Середовище:** macOS (Docker у Lima), коміт b6ef2fe

### Кроки відтворення

1. Локально виконати `pnpm install` (створюються `apps/api/node_modules`, `apps/web/node_modules` з бінарниками для darwin).
2. `docker build -f apps/web/Dockerfile .` і подивитися на розмір контексту.

### Очікуваний результат

У контекст збирання не потрапляють `node_modules`, `.next`, `dist`, `coverage`, `.git` з жодного рівня; залежності встановлюються всередині образу під linux.

### Фактичний результат

Правило `node_modules` без `**/` відсікає лише кореневу теку. Вкладені `apps/*/node_modules` (сотні МБ, нативні модулі для macOS) і `apps/web/.next` копіюються в контекст. Через це збирання повільніше, а `COPY` може підмінити linux-залежності хостовими.

### Виправлення

Шаблони `**/node_modules`, `**/dist`, `**/.next`, `**/coverage`, а також `.git`, `.github`. Коміт https://github.com/sikorskyiii/roombook/commit/4660572.
