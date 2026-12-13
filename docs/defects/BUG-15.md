---
title: '[BUG-15] Пароль smoke-адміністратора потрапляє в публічний артефакт Playwright'
labels: bug,ci,security,severity:critical,priority:P1,found-by:deploy
fix: 55c147e
---

**Серйозність:** Critical · **Пріоритет:** P1 · **Де виявлено:** аналіз артефакту `prod-smoke-report` після падіння post-deploy smoke (shift-right)
**Середовище:** GitHub Actions, публічний репозиторій; прогін [49047457803](https://github.com/sikorskyiii/roombook/actions/runs/49047457803) (спроба 2, `c9ad0d2`); Playwright з `trace: 'retain-on-failure'`

### Кроки відтворення

1. Довести TC-E2E-02 `@prod` до падіння після того, як форму входу заповнено (див. BUG-14).
2. Завантажити артефакт `prod-smoke-report` і відкрити `error-context.md` (або trace) упалого тесту.

### Очікуваний результат

Артефакт не містить значень секретів. У лозі GitHub маскує `SMOKE_ADMIN_PASSWORD`, і в артефактах цей секрет теж не має з'являтися.

### Фактичний результат

`error-context.md` містить знімок сторінки разом зі значенням поля «Пароль». Маскування GitHub діє лише на лог, а артефакти не захищає, тому кожен, хто відкрив публічний артефакт, міг побачити пароль адміністратора проду. Trace Playwright містить ті самі значення.

### Виправлення

- Негайно: артефакт видалено, пароль smoke-адміністратора змінено, секрет `SMOKE_ADMIN_PASSWORD` оновлено.
- У workflow: `test:prod` запускається з `--trace off`, а в `prod-smoke-report` потрапляють лише `junit.xml` і скриншоти (`*.png`), де поле пароля замасковане. Коміт https://github.com/sikorskyiii/roombook/commit/55c147e, PR https://github.com/sikorskyiii/roombook/pull/21.

Перевірено демо-прогоном [49091436993](https://github.com/sikorskyiii/roombook/actions/runs/49091436993), де smoke упав навмисно. Артефакт містить лише `junit.xml` і два скриншоти: пароль на них замаскований, `error-context.md` і trace відсутні. У `junit.xml` трапляється лише вихідний код тесту (`fill(password)`), а не значення.
