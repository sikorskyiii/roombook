---
title: '[BUG-07] CI: неіснуючий тег aquasecurity/trivy-action@0.33.1 блокує job сканування образу'
labels: bug,ci,severity:major,priority:P1,found-by:ci-config
fix: f34f7df
---

**Серйозність:** Major · **Пріоритет:** P1 · **Де виявлено:** конфігурація CI, job «Build image and scan (Trivy)»
**Середовище:** GitHub Actions; run [46931691670](https://github.com/sikorskyiii/roombook/actions/runs/46931691670)

### Кроки відтворення

1. Запушити `ci.yml` з `uses: aquasecurity/trivy-action@0.33.1`.

### Очікуваний результат

Job збирає образ і сканує його.

### Фактичний результат

`Unable to resolve action aquasecurity/trivy-action@0.33.1, unable to find version 0.33.1`: теги мають префікс `v`. Образ не сканується, і смоук-тест після нього теж не запускається.

### Виправлення

Action закріплено за повним SHA коміту (захист від підміни тегу, supply chain). Коміт https://github.com/sikorskyiii/roombook/commit/f34f7df.
