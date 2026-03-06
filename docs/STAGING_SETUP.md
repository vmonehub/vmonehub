# Staging Setup (VMOneHub Platform)

This guide deploys the full Traefik + Docker platform to staging with split domains and shared auth.

## 1. Required DNS Records

Point these A records to your staging server public IP:

- `www.staging.vmonehub.com`
- `staging.vmonehub.com`
- `billx.staging.vmonehub.com`
- `admin.staging.vmonehub.com`
- `sales.staging.vmonehub.com`
- `erp.staging.vmonehub.com`
- `api.staging.vmonehub.com`

## 2. Server Prerequisites

Install and verify:

- Docker Engine + Docker Compose plugin
- Git
- `curl`
- Optional (for Nginx cutover): `systemctl`

## 3. Environment Configuration

Set staging values in:

- `env/global/global.staging.env`
- `env/services/*.env`

If missing, copy from templates first:

```bash
cp env/global/global.staging.example.env env/global/global.staging.env
for f in env/services/*.example.env; do cp "$f" "${f%.example.env}.env"; done
```

Critical values:

- `DOMAIN_BASE=staging.vmonehub.com`
- strong `POSTGRES_PASSWORD`
- strong `JWT_SECRET`
- aligned waitlist key:
  - `env/services/erp.env` -> `WAITLIST_API_KEY=...`
  - `env/services/vmonehub-root.env` -> `WAITLIST_API_KEY=...`

## 4. Deploy Staging

From repository root on server:

```bash
bash infrastructure/scripts/remote/deploy-platform.sh staging
```

Or via GitHub Actions:

- push to `develop`
- workflow `.github/workflows/deploy.yml` runs staging deploy job

Optional variable for cutover testing:

- `STAGING_DISABLE_NGINX_AFTER_DEPLOY=true` (GitHub Environment variable)

## 5. Validate

The deploy script validates:

- Traefik routing for root/product/admin/sales domains
- ERP health endpoint via domain route
- optional safe Nginx disable after route success

Manual spot-check:

```bash
curl -H "Host: www.staging.vmonehub.com" http://127.0.0.1/
curl -H "Host: billx.staging.vmonehub.com" http://127.0.0.1/
curl -H "Host: erp.staging.vmonehub.com" http://127.0.0.1/health
```

## 6. Waitlist Persistence

Root waitlist submissions now persist in backend DB table:

- `ProductWaitlistLead`

Migration to apply on staging:

```bash
cd backend
npm run prisma:migrate:deploy
```
