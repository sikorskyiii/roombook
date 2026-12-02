---
title: '[BUG-08] CI: CodeQL не завантажує результати (немає actions: read, code scanning вимкнено)'
labels: bug,ci,severity:minor,priority:P2,found-by:ci-config
fix: 1dd8f93
---

**Серйозність:** Minor · **Пріоритет:** P2 · **Де виявлено:** конфігурація CI, workflow CodeQL
**Середовище:** GitHub Actions, `github/codeql-action@v3`; run [46935204316](https://github.com/sikorskyiii/roombook/actions/runs/46935204316)

### Кроки відтворення

1. Запушити `codeql.yml` з `permissions: contents: read, security-events: write`.

### Очікуваний результат

Аналіз завершується, SARIF з'являється у Security → Code scanning.

### Фактичний результат

Аналіз проходить (63 TS + 5 JS файлів), але крок upload падає: спершу `Resource not accessible by integration` (немає `actions: read`), потім `Code scanning is not enabled for this repository`.

### Виправлення

1. Додано `actions: read`, коміт https://github.com/sikorskyiii/roombook/commit/1dd8f93.
2. У налаштуваннях репозиторію ввімкнено Code scanning (Advanced setup).
