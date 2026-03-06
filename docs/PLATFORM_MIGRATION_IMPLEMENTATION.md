# Platform Migration Implementation (VMBillX)

This repository now includes a modular SaaS platform scaffold with staged migration support.

## What changed

1. Existing `web` app was renamed and moved to `apps/vmbillx`.
2. Sales and Admin web apps are now separated into `apps/sales-panel` and `apps/admin-panel`.
3. Existing CI workflows now include separate app pipelines (`vmbillx`, `admin-panel`, `sales-panel`).
4. New platform stack is at `infrastructure/docker/docker-compose.yml` using Traefik.
5. Service folders exist under `services/` for identity, billing, invoice, analytics, and ERP transition tracking.
6. Environment split exists under `env/global` and `env/services`.
7. Database init scripts exist under `infrastructure/docker/initdb`.
8. Nginx-based compose/config files were removed from active architecture.
9. Mobile app tracks are split under `mobile/apps` (`vmbillx-mobile`, `sales-mobile`, `vmtaskx-mobile`).
10. `apps/vmonehub-root` now includes root product suite pages (`/`, `/products`, `/roadmap`, `/about`, `/contact`, `/privacy`, `/terms`) and waitlist capture endpoint (`POST /api/waitlist`).
11. Root waitlist submissions are now persisted in backend table `ProductWaitlistLead` via `POST /public/waitlist`.
12. Deployment/cutover automation uses `infrastructure/scripts/remote/deploy-platform.sh` with optional safe nginx disable.

## Domain routing split

Traefik routers now support:
- `www.<domain>` -> `vmonehub-root`
- `<domain>` -> redirect to `www.<domain>`
- `billx.<domain>` -> `vmbillx`
- `admin.<domain>` -> `admin-panel`
- `sales.<domain>` -> `sales-panel`
- `api.<domain>/identity/*` -> `identity-service`
- `api.<domain>/billing/*` -> `billing-service`

## Database alignment

PostgreSQL initializes these databases:
- `auth_db`
- `billing_db`
- `erp_db`
- `invoice_db`
- `analytics_db`

### Shared payment ownership

`billing_db.payments` is defined as the common payment ledger for all apps and services.

Recommended integration rule:
- Product services must write payment intents/events through Billing Service and must not create isolated payment ledgers.

## Global Auth alignment

Identity/login is now aligned for one global sign-in contract across web and mobile:
- `POST /auth/login` issues one JWT contract with active and accessible tenant context.
- `POST /auth/switch-tenant` re-issues token for another tenant without re-entering credentials.
- `GET /auth/session` returns latest session context for app bootstrapping.

Token claims include:
- `tenantId` (active tenant)
- `tenantIds` (all active tenant memberships)
- `tenantRolesById` (tenant-level role map)
- `appAccess` and `products`

Tenant membership storage:
- New relational mapping table: `TenantUser` (`tenantId`, `userId`, `role`, `branchId`, `isDefault`)
- Existing `User.tenantId` remains for backward compatibility as the primary/default tenant pointer.

## Rollout order

1. Deploy staging stack with `infrastructure/docker/docker-compose.yml`.
2. Validate routing and health endpoints through Traefik.
3. Point VMBillX traffic to Traefik.
4. Gradually split domain logic from `backend` into dedicated services.
5. Keep domain routing isolated per app (`admin`, `sales`, `vmbillx`).

## CI/CD branch mapping

1. `develop` -> staging deployment.
2. `main` -> production deployment.

Workflow file:
- `.github/workflows/deploy.yml`

Required GitHub Secrets:
- `STAGING_SSH_HOST`
- `STAGING_SSH_USER`
- `STAGING_SSH_KEY`
- `STAGING_SSH_PORT` (optional, defaults to 22)
- `STAGING_DEPLOY_PATH`
- `PRODUCTION_SSH_HOST`
- `PRODUCTION_SSH_USER`
- `PRODUCTION_SSH_KEY`
- `PRODUCTION_SSH_PORT` (optional, defaults to 22)
- `PRODUCTION_DEPLOY_PATH`
