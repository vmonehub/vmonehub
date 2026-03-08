#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "Usage: $0 <staging|production>"
}

DEPLOY_ENV="${1:-}"
if [[ "$DEPLOY_ENV" != "staging" && "$DEPLOY_ENV" != "production" ]]; then
  usage
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"
ENV_FILE="$ROOT_DIR/env/global/global.${DEPLOY_ENV}.env"
COMPOSE_FILE="$ROOT_DIR/infrastructure/docker/docker-compose.yml"

DISABLE_NGINX_AFTER_DEPLOY="${DISABLE_NGINX_AFTER_DEPLOY:-false}"
ENABLE_NGINX_ROLLBACK_ON_FAILURE="${ENABLE_NGINX_ROLLBACK_ON_FAILURE:-true}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: env file not found: $ENV_FILE"
  exit 1
fi

if [[ ! -f "$COMPOSE_FILE" ]]; then
  echo "ERROR: compose file not found: $COMPOSE_FILE"
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: docker is required on deploy host."
  exit 1
fi

compose() {
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

extract_env_value() {
  local key="$1"
  awk -F= -v key="$key" '$1 == key { print substr($0, index($0, "=") + 1) }' "$ENV_FILE" | tail -n 1 | tr -d '\r'
}

DOMAIN_BASE="$(extract_env_value DOMAIN_BASE)"
if [[ -z "$DOMAIN_BASE" ]]; then
  echo "ERROR: DOMAIN_BASE is required in $ENV_FILE"
  exit 1
fi

run_root_cmd() {
  if [[ "$(id -u)" -eq 0 ]]; then
    "$@"
    return 0
  fi

  if command -v sudo >/dev/null 2>&1; then
    sudo "$@"
    return 0
  fi

  echo "ERROR: root privileges are required for command: $*"
  return 1
}

wait_for_route() {
  local host="$1"
  local path="$2"
  local retries="${3:-60}"
  local delay_seconds="${4:-2}"

  local attempt
  for attempt in $(seq 1 "$retries"); do
    if curl -fsS --max-time 5 -o /dev/null -H "Host: ${host}" "http://127.0.0.1${path}"; then
      echo "OK: http://127.0.0.1${path} (Host: ${host})"
      return 0
    fi

    sleep "$delay_seconds"
  done

  echo "ERROR: route check failed for host=${host} path=${path}"
  return 1
}

validate_routes() {
  wait_for_route "www.${DOMAIN_BASE}" "/" 60 2
  wait_for_route "billx.${DOMAIN_BASE}" "/" 60 2
  wait_for_route "admin.${DOMAIN_BASE}" "/" 60 2
  wait_for_route "sales.${DOMAIN_BASE}" "/" 60 2
  wait_for_route "erp.${DOMAIN_BASE}" "/health" 80 2
}

nginx_is_present() {
  if ! command -v systemctl >/dev/null 2>&1; then
    return 1
  fi

  systemctl list-unit-files nginx.service >/dev/null 2>&1
}

nginx_is_active() {
  if ! command -v systemctl >/dev/null 2>&1; then
    return 1
  fi

  run_root_cmd systemctl is-active --quiet nginx
}

rollback_nginx_if_needed() {
  if [[ "${ENABLE_NGINX_ROLLBACK_ON_FAILURE,,}" != "true" ]]; then
    return 0
  fi

  if ! nginx_is_present; then
    return 0
  fi

  echo "Rolling back: enabling and starting nginx."
  run_root_cmd systemctl enable nginx >/dev/null 2>&1 || true
  run_root_cmd systemctl start nginx >/dev/null 2>&1 || true
}

safe_disable_nginx() {
  if [[ "${DISABLE_NGINX_AFTER_DEPLOY,,}" != "true" ]]; then
    echo "Nginx disable skipped (DISABLE_NGINX_AFTER_DEPLOY=${DISABLE_NGINX_AFTER_DEPLOY})."
    return 0
  fi

  if ! nginx_is_present; then
    echo "Nginx service is not installed on this host."
    return 0
  fi

  if ! nginx_is_active; then
    echo "Nginx service is already inactive."
    return 0
  fi

  echo "Disabling nginx after successful Traefik routing checks."
  run_root_cmd systemctl stop nginx
  run_root_cmd systemctl disable nginx >/dev/null 2>&1 || true

  if nginx_is_active; then
    echo "ERROR: nginx is still active after stop."
    return 1
  fi

  if command -v ss >/dev/null 2>&1; then
    if ! ss -ltn | grep -Eq ':(80|443)\s'; then
      echo "ERROR: no listener found on ports 80/443 after nginx disable."
      return 1
    fi
  fi

  echo "Re-validating public routes after nginx disable."
  validate_routes

  echo "Nginx disable completed safely."
}

echo "[deploy] Environment: $DEPLOY_ENV"
echo "[deploy] Domain base: $DOMAIN_BASE"
echo "[deploy] Validating compose config"
compose config >/dev/null

echo "[deploy] Starting/updating platform containers"
compose up -d --build --remove-orphans

echo "[deploy] Applying ERP Prisma migrations"
compose run --rm erp-service npm run prisma:migrate:deploy

echo "[deploy] Container status"
compose ps

echo "[deploy] Validating Traefik routes"
if ! validate_routes; then
  echo "[deploy] Route validation failed."
  exit 1
fi

if ! safe_disable_nginx; then
  echo "[deploy] Nginx disable failed; attempting rollback if enabled."
  rollback_nginx_if_needed
  exit 1
fi

echo "[deploy] Completed successfully for $DEPLOY_ENV"
