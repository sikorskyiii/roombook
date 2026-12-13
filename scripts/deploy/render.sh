#!/usr/bin/env bash
# Мінімальний клієнт Render REST API для deploy.yml.
#   render.sh current <serviceId>          → image ref поточного live-розгортання (порожньо, якщо немає)
#   render.sh deploy  <serviceId> <image>  → розгортає образ і чекає статусу live (код 1 при збої)
# Потрібна змінна RENDER_API_KEY.
set -euo pipefail

API=https://api.render.com/v1
: "${RENDER_API_KEY:?RENDER_API_KEY is not set}"

call() {
  local body code
  body=$(curl -sS --retry 3 --retry-all-errors -w '\n%{http_code}' \
    -H "Authorization: Bearer $RENDER_API_KEY" -H 'Accept: application/json' "$@")
  code=${body##*$'\n'}
  body=${body%$'\n'*}
  if [ "$code" -ge 400 ]; then
    # Текст відповіді Render пояснює причину (напр. брак прав ключа), тому виводимо його в лог
    echo "Render API returned HTTP $code: $body" >&2
    return 1
  fi
  printf '%s\n' "$body"
}

current() {
  call "$API/services/$1/deploys?limit=20" |
    jq -r '[.[] | (.deploy // .) | select(.status == "live")][0].image.ref // empty'
}

deploy() {
  local service=$1 image=$2 id status
  id=$(call -X POST -H 'Content-Type: application/json' \
    -d "$(jq -n --arg img "$image" '{imageUrl: $img}')" \
    "$API/services/$service/deploys" | jq -r '.id // .deploy.id')
  echo "Render deploy $id: $image" >&2
  # Render перемикає трафік лише після проходження health check; чекаємо до 15 хв
  for _ in $(seq 90); do
    status=$(call "$API/services/$service/deploys/$id" | jq -r '.status')
    case "$status" in
      live) echo "Render deploy $id is live" >&2; return 0 ;;
      build_failed | update_failed | pre_deploy_failed | canceled | deactivated)
        echo "Render deploy $id ended with status $status" >&2; return 1 ;;
    esac
    sleep 10
  done
  echo "Render deploy $id timed out (last status $status)" >&2
  return 1
}

cmd=${1:-}
shift || true
case "$cmd" in
  current) current "$@" ;;
  deploy) deploy "$@" ;;
  *) echo "usage: $0 current <serviceId> | deploy <serviceId> <image>" >&2; exit 2 ;;
esac
