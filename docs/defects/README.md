# Реєстр дефектів

| ID                                                                             | Дефект                                                         | Severity | Priority | Де виявлено            | Fix-коміт | Статус               |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------- | -------- | -------- | ---------------------- | --------- | -------------------- |
| [BUG-01](BUG-01.md) ([#1](https://github.com/sikorskyiii/roombook/issues/1))   | Вразливі deepmerge-ts і effect (транзитивні залежності Prisma) | Major    | P2       | SCA (pnpm audit)       | 0f49dbc   | Closed               |
| [BUG-02](BUG-02.md) ([#2](https://github.com/sikorskyiii/roombook/issues/2))   | 56 CVE HIGH/CRITICAL в образі API                              | Critical | P1       | Trivy                  | 0398746   | Closed               |
| [BUG-03](BUG-03.md) ([#3](https://github.com/sikorskyiii/roombook/issues/3))   | postcss 8.4.31 в образі web                                    | Major    | P2       | Trivy                  | 4bd2ff2   | Closed               |
| [BUG-04](BUG-04.md) ([#4](https://github.com/sikorskyiii/roombook/issues/4))   | .dockerignore пропускає вкладені node_modules                  | Minor    | P3       | Ручна перевірка        | 4660572   | Closed               |
| [BUG-05](BUG-05.md) ([#5](https://github.com/sikorskyiii/roombook/issues/5))   | Немає заголовків безпеки у web                                 | Major    | P2       | DAST (ZAP)             | 8e5d8c9   | Closed               |
| [BUG-06](BUG-06.md) ([#6](https://github.com/sikorskyiii/roombook/issues/6))   | gitleaks-action падає на першому push                          | Minor    | P2       | Конфігурація CI        | f34f7df   | Closed               |
| [BUG-07](BUG-07.md) ([#7](https://github.com/sikorskyiii/roombook/issues/7))   | Неіснуючий тег trivy-action                                    | Major    | P1       | Конфігурація CI        | f34f7df   | Closed               |
| [BUG-08](BUG-08.md) ([#8](https://github.com/sikorskyiii/roombook/issues/8))   | CodeQL не завантажує SARIF                                     | Minor    | P2       | Конфігурація CI        | 1dd8f93   | Closed               |
| [BUG-09](BUG-09.md) ([#9](https://github.com/sikorskyiii/roombook/issues/9))   | CSP з 'unsafe-inline' у script-src                             | Minor    | P3       | DAST (ZAP)             | —         | Open (risk accepted) |
| [BUG-10](BUG-10.md) ([#10](https://github.com/sikorskyiii/roombook/issues/10)) | Час без часового поясу зсувається                              | Major    | P1       | Ревʼю коду, API-тест   | 11518a9   | Closed (PR #12)      |
| [BUG-11](BUG-11.md) ([#11](https://github.com/sikorskyiii/roombook/issues/11)) | Паралельні запити обходять ліміт студента                      | Major    | P2       | Ревʼю коду, API-тест   | 1baca63   | Closed (PR #12)      |
| [BUG-12](BUG-12.md) ([#15](https://github.com/sikorskyiii/roombook/issues/15)) | Nightly: k6 не записує summary.json                            | Minor    | P3       | Конфігурація CI        | 7551edb   | Closed (PR #16)      |
| [BUG-13](BUG-13.md) ([#25](https://github.com/sikorskyiii/roombook/issues/25)) | Ключу Render API бракує scope deploys.run                      | Major    | P1       | Розгортання в прод     | a71c159   | Closed (PR #20)      |
| [BUG-14](BUG-14.md) ([#26](https://github.com/sikorskyiii/roombook/issues/26)) | Після розгортання вхід іде на localhost:3001                   | Critical | P1       | Post-deploy smoke      | f704b79   | Closed (PR #22)      |
| [BUG-15](BUG-15.md) ([#27](https://github.com/sikorskyiii/roombook/issues/27)) | Пароль smoke-адміна в артефакті Playwright                     | Critical | P1       | Артефакт smoke у проді | 55c147e   | Closed (PR #21)      |

Життєвий цикл: New → Open → In progress → Fixed (коміт `fix(...)`) → Verified (зелений прогін CI зі стадією, яка виявила дефект) → Closed. Відкладені дефекти мають мітку `risk-accepted`.
