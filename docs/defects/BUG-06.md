---
title: '[BUG-06] CI: gitleaks-action падає на першому push у новий репозиторій'
labels: bug,ci,severity:minor,priority:P2,found-by:ci-config
fix: f34f7df
---

**Серйозність:** Minor · **Пріоритет:** P2 · **Де виявлено:** конфігурація CI, job «Dependency audit and secret scan»
**Середовище:** GitHub Actions ubuntu-latest, `gitleaks/gitleaks-action@v2`; run [46931691670](https://github.com/sikorskyiii/roombook/actions/runs/46931691670)

### Кроки відтворення

1. Створити новий репозиторій і запушити гілку `main` з workflow `ci.yml`.

### Очікуваний результат

Gitleaks сканує історію і проходить, бо секретів немає.

### Фактичний результат

`ERR failed to scan Git repository error="stderr is not empty"`, `Unexpected exit code [1]`: action будує діапазон `before..after`, а для першого push батьківського коміту немає. Конвеєр червоний без жодного реального секрету (хибнопозитивний результат).

### Виправлення

Gitleaks CLI запускається напряму (`gitleaks git --redact`) на повній історії (`fetch-depth: 0`). Коміт https://github.com/sikorskyiii/roombook/commit/f34f7df.
