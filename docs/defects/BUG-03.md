---
title: '[BUG-03] Образ web: postcss 8.4.31 з Next.js має 2 вразливості HIGH'
labels: bug,security,docker,severity:major,priority:P2,found-by:trivy
fix: 4bd2ff2
---

**Серйозність:** Major · **Пріоритет:** P2 · **Де виявлено:** сканування образу (Trivy), job «Build image and scan (Trivy)» для web
**Середовище:** GitHub Actions ubuntu-latest; коміт 74c01a7

### Кроки відтворення

1. `docker build -f apps/web/Dockerfile -t roombook-web .`
2. `trivy image --severity HIGH,CRITICAL --exit-code 1 roombook-web`

### Очікуваний результат

Жодної вразливості HIGH/CRITICAL.

### Фактичний результат

`next/node_modules/postcss` 8.4.31 (Next.js фіксує цю версію):

- GHSA-6g55-p6wh-862q (CVE-2026-45623), читання довільних файлів через `sourceMappingURL`;
- GHSA-r28c-9q8g-f849 (CVE-2026-73646), path traversal під час автозавантаження source map.

### Виправлення

`pnpm.overrides`: `postcss@<8.5.18 → ^8.5.18`. Коміт https://github.com/sikorskyiii/roombook/commit/4bd2ff2.
