# Platform Docker Stack

## Start staging profile locally

```bash
docker compose \
  --env-file ../../env/global/global.staging.env \
  -f docker-compose.yml \
  up -d --build
```

## Stop stack

```bash
docker compose \
  --env-file ../../env/global/global.staging.env \
  -f docker-compose.yml \
  down
```

## Notes

- Web apps are split by domain:
  - `vmbillx`
  - `admin-panel`
  - `sales-panel`
- PostgreSQL init scripts under `initdb/` create service databases automatically on first boot.
- `billing_db.payments` is the shared payment ledger for all apps.
- Remote deploy/cutover helper:
  - `infrastructure/scripts/remote/deploy-platform.sh <staging|production>`
  - Supports optional safe nginx disable with `DISABLE_NGINX_AFTER_DEPLOY=true`.
