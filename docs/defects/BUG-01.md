---
title: '[BUG-01] Вразливі транзитивні залежності Prisma: deepmerge-ts і effect (HIGH)'
labels: bug,security,severity:major,priority:P2,found-by:sca
fix: 0f49dbc
---

**Серйозність:** Major · **Пріоритет:** P2 · **Де виявлено:** SCA (`pnpm audit`), job «Dependency audit and secret scan»
**Середовище:** локально, Node 20.19.4, pnpm; коміт fba4132

### Кроки відтворення

1. `git checkout fba4132 && pnpm install --frozen-lockfile`
2. `pnpm audit --audit-level high`

### Очікуваний результат

Аудит завершується з кодом 0, вразливостей рівня HIGH і вище немає.

### Фактичний результат

Код виходу 1, дві вразливості HIGH у транзитивних залежностях `prisma` / `@prisma/config`:

- `deepmerge-ts < 8.0.0`: GHSA-ggr8-5vv4-36mx (CVE-2026-40345), вичерпання стека під час злиття рекурсивних об'єктів;
- `effect <= 3.22.0`: GHSA-7589-6fvf-x4pw (CVE-2026-121707), ReDoS у `Schema.TemplateLiteral`.

### Виправлення

`pnpm.overrides` у кореневому `package.json`: `deepmerge-ts@<8 → ^8.0.0`, `effect@<3.22.1 → ^3.22.1`. Коміт https://github.com/sikorskyiii/roombook/commit/0f49dbc. Регресію закриває крок `pnpm audit` у CI.
