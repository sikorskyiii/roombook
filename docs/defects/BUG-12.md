---
title: '[BUG-12] Nightly: k6 не записує summary.json, крок звіту мовчки падає'
labels: bug,ci,severity:minor,priority:P3,found-by:ci-config
fix: 7551edb
---

**Серйозність:** Minor · **Пріоритет:** P3 · **Де виявлено:** конфігурація CI, під час збирання метрик nightly-прогону
**Середовище:** GitHub Actions ubuntu-latest, `grafana/k6:1.3.0`; run [46960091809](https://github.com/sikorskyiii/roombook/actions/runs/46960091809)

### Кроки відтворення

1. `gh workflow run nightly.yml`
2. Відкрити summary прогону й артефакт `nightly-reports`.

### Очікуваний результат

У summary є таблиця k6, в артефакті є `load/results/summary.json`.

### Фактичний результат

Таблиці k6 немає. Крок «k6 summary» падає з `MODULE_NOT_FOUND`, але завершується успішно через `|| true`. Контейнер k6 (uid 12345) не може записати файл у теку runner (uid 1001, 755). Локально в Lima дефект не відтворюється.

### Виправлення

k6 запускається з `--user "$(id -u):$(id -g)"`, `|| true` прибрано. Коміт https://github.com/sikorskyiii/roombook/commit/7551edb, PR https://github.com/sikorskyiii/roombook/pull/16. Перевірено nightly на гілці виправлення (run [46961878433](https://github.com/sikorskyiii/roombook/actions/runs/46961878433)): `summary.json` в артефакті, 11 337 запитів, p95 = 18.4 мс.
