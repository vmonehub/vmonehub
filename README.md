# VMOneHub Platform

Modular SaaS platform with separate web apps, service boundaries, Traefik routing, and multi-DB isolation.

## Web Apps

- `apps/vmonehub-root` (root marketing/discovery site)
- `apps/vmbillx` (tenant portal)
- `apps/admin-panel` (admin domain app)
- `apps/sales-panel` (sales domain app)

`apps/vmonehub-root` pages:

- `/` Home
- `/products` Product catalog (filter + sort)
- `/roadmap` Launch roadmap
- `/about` Platform overview
- `/contact` Sales + waitlist form (`POST /api/waitlist`)
- `/privacy`
- `/terms`

## Backend Services

- `services/identity-service`
- `services/billing-service`
- `services/erp-service` (currently mapped to `backend/` runtime)
- `services/invoice-service`
- `services/analytics-service`

Platform waitlist persistence:

- `POST /public/waitlist` (backend, stored in `ProductWaitlistLead`)
- Root app endpoint `POST /api/waitlist` proxies to backend waitlist API

## Infrastructure

- Traefik + Docker Compose: `infrastructure/docker/docker-compose.yml`
- Traefik config: `infrastructure/traefik/traefik.yml`
- DB init scripts: `infrastructure/docker/initdb/*`
- Environments: `env/global/*`, `env/services/*`
- Remote deploy/cutover script: `infrastructure/scripts/remote/deploy-platform.sh`

## Domain Routing

- `www.vmonehub.com` -> `vmonehub-root`
- `vmonehub.com` -> 301 redirect to `www.vmonehub.com`
- `billx.vmonehub.com` -> `vmbillx`
- `admin.vmonehub.com` -> `admin-panel`
- `sales.vmonehub.com` -> `sales-panel`

## Database Alignment

Postgres creates isolated DBs:

- `auth_db`
- `billing_db`
- `erp_db`
- `invoice_db`
- `analytics_db`

Common payment ownership:

- `billing_db.payments` is shared/common for all apps.

## Global Auth (Web + Mobile)

- One global identity token is issued by `POST /auth/login`.
- Token now carries:
  - `tenantId` (active tenant context)
  - `tenantIds` (all active tenant memberships)
  - `tenantRolesById` (tenant-level role mapping)
  - `appAccess` (allowed apps/portals)
- Tenant context switch without re-login:
  - `POST /auth/switch-tenant` with `tenantId`
- Session refresh for current user:
  - `GET /auth/session`
- Tenant admins can own multiple tenants under one login via membership mapping.

Apply DB changes:

```bash
cd backend
npm run prisma:migrate:deploy
```

## Run Platform

Staging:

```bash
npm run platform:staging:up
npm run platform:staging:logs
npm run platform:staging:down
```

Production:

```bash
npm run platform:prod:up
npm run platform:prod:logs
npm run platform:prod:down
```

Validate compose:

```bash
npm run platform:config:check
```

Pre-push safety check (secrets + build + compose validation):

```bash
npm run validate:prepush
```

## Local Dev

Install dependencies for all separated web apps:

```bash
npm run bootstrap:apps
```

Backend + VMBillX:

```bash
npm run dev
```

All web apps + backend + Prisma Studio:

```bash
npm run dev:all
```

Shortcut:

```bash
npm run start:all
```

Default local app ports in `dev:all`:

- `vmbillx`: `3000`
- `admin-panel`: `3001`
- `sales-panel`: `3002`
- `vmonehub-root`: `3003`
- `backend`: `4000`

## CI/CD

- `backend-ci.yml`
- `vmbillx-ci.yml`
- `vmonehub-root-ci.yml`
- `admin-panel-ci.yml`
- `sales-panel-ci.yml`
- `deploy.yml`

Deploy mapping:

- `develop` -> staging
- `main` -> production

## Mobile Apps

- `mobile/apps/vmbillx-mobile`
- `mobile/apps/sales-mobile`
- `mobile/apps/vmtaskx-mobile`

## Product PRD

- Root website product suite PRD:
  - `docs/VMOneHub_Root_Website_Premium_Product_Suite_PRD.md`

## Cutover Artifacts

- DNS and subdomain mapping:
  - `docs/CUTOVER_DNS_SUBDOMAIN_MAPPING.md`
- TLS and Traefik certificate checklist:
  - `docs/CUTOVER_TLS_TRAEFIK_CERT_CHECKLIST.md`
- GitHub staging/production secrets and variables matrix:
  - `docs/CUTOVER_GITHUB_ENV_MATRIX.md`
