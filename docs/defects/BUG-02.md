---
title: '[BUG-02] Образ API містить 56 CVE рівня HIGH/CRITICAL (пакети Debian і вбудований npm)'
labels: bug,security,docker,severity:critical,priority:P1,found-by:trivy
fix: 0398746
---

**Серйозність:** Critical · **Пріоритет:** P1 · **Де виявлено:** сканування образу (Trivy), job «Build image and scan (Trivy)»
**Середовище:** GitHub Actions ubuntu-latest, базовий образ `node:20-bookworm-slim`; run [46932299471](https://github.com/sikorskyiii/roombook/actions/runs/46932299471), коміт f34f7df

### Кроки відтворення

1. `docker build -f apps/api/Dockerfile -t roombook-api .`
2. `trivy image --severity HIGH,CRITICAL --exit-code 1 roombook-api`

### Очікуваний результат

Жодної вразливості HIGH/CRITICAL, для якої є виправлена версія.

### Фактичний результат

- ОС (Debian 12): 25 (HIGH 20, CRITICAL 5): gnutls (CVE-2026-33845), perl-base (CVE-2026-13221), pcre2, zlib, apt, libcap2, linux-pam тощо;
- `usr/local/lib/node_modules/npm`: 31 (HIGH 29, CRITICAL 2): cross-spawn (CVE-2026-137199), brace-expansion, glob (CVE-2025-64756), ip-address тощо.

npm і corepack у runtime-образі не потрібні: застосунок запускається через `node dist/main.js`.

### Виправлення

У runtime-стадії додано `apt-get upgrade` і видалення npm/corepack. Коміт https://github.com/sikorskyiii/roombook/commit/0398746.
