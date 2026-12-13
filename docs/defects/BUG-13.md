---
title: '[BUG-13] Deploy: ключу Render API бракує scope deploys.run, розгортання падає з 403'
labels: bug,ci,severity:major,priority:P1,found-by:deploy
fix: a71c159
---

**Серйозність:** Major · **Пріоритет:** P1 · **Де виявлено:** розгортання в прод (shift-right), крок «Deploy api and web to Render»
**Середовище:** GitHub Actions ubuntu-latest, Render Free (Frankfurt); прогони [49046222292](https://github.com/sikorskyiii/roombook/actions/runs/49046222292) (`69ecdc6`) і [49047457803](https://github.com/sikorskyiii/roombook/actions/runs/49047457803), спроба 1 (`c9ad0d2`)

### Кроки відтворення

1. Створити ключ Render API без scope `deploys.run` і зберегти його в секреті `RENDER_API_KEY`.
2. Злити PR у main. Після зеленого CI workflow «Deploy» стартує автоматично.

### Очікуваний результат

`POST /v1/services/{id}/deploys` створює розгортання, і workflow чекає статусу `live`.

### Фактичний результат

Запит повертає 403. Читання розгортань (`GET`) при цьому проходить. Спочатку в лозі був лише рядок `curl: (22) … 403`: тіло відповіді губилося всередині `$(…)`. Після виправлення діагностики Render показав причину: `insufficient_token_scope`, endpoint вимагає scope `deploys.run`. Прод не змінився, бо розгортання не почалося.

### Виправлення

- Діагностика: `scripts/deploy/render.sh` виводить HTTP-статус і текст відповіді Render при коді ≥ 400. Коміт https://github.com/sikorskyiii/roombook/commit/a71c159, PR https://github.com/sikorskyiii/roombook/pull/20.
- Причина: ключ перевипущено з scope Deploys (`deploys.run`) і оновлено секрет `RENDER_API_KEY`. Код для цього змінювати не довелося.

Перевірено повторною спробою прогону [49047457803](https://github.com/sikorskyiii/roombook/actions/runs/49047457803) (спроба 2): крок Render пройшов.
