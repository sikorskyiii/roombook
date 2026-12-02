---
title: "[BUG-09] CSP дозволяє 'unsafe-inline' у script-src (залишковий ризик)"
labels: bug,security,web,severity:minor,priority:P3,found-by:dast,risk-accepted
fix:
---

**Серйозність:** Minor · **Пріоритет:** P3 · **Де виявлено:** DAST (OWASP ZAP baseline) після виправлення BUG-05
**Середовище:** compose-стек, web на :3000; коміт 8e5d8c9

### Кроки відтворення

1. `curl -sI http://localhost:3000/login | grep -i content-security-policy`

### Очікуваний результат

`script-src 'self' 'nonce-…'` без `'unsafe-inline'`.

### Фактичний результат

`script-src 'self' 'unsafe-inline'`. Next.js App Router вставляє inline-скрипти гідрації. Без nonce CSP слабше захищає від XSS.

### Рішення

Ризик прийнято на поточній ітерації: токен у localStorage, користувацький HTML ніде не рендериться, React екранує вивід. Повне виправлення: nonce, який генерує `middleware.ts`, і динамічний рендеринг сторінок. Статус: **Open / Deferred**.
