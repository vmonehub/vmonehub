# Production Setup

This document describes the production-ready separation of web, API server, and database.

For managed PostgreSQL with TLS at edge using Certbot, use:

1. `docs/PRODUCTION_SUPABASE_TLS.md`

## 1. Architecture

1. Public traffic enters `gateway` (`nginx`).
2. `gateway` routes:
   - `/` to `web` (Next.js)
   - `/api/*` to `api` (NestJS)
3. `api` talks to `db` (PostgreSQL) on an internal-only network.
4. `db` is not exposed to host/public ports.

## 2. Files Added for Production

1. `docker-compose.prod.yml`
2. `infra/nginx/default.conf`
3. `backend/Dockerfile`
4. `backend/docker-entrypoint.sh`
5. `web/Dockerfile`
6. `.env.production.example`
7. `backend/.env.example`
8. `web/.env.example`

## 3. One-Time Setup

From repo root:

```bash
cp .env.production.example .env.production
```

Set secure values in `.env.production`:

1. `POSTGRES_PASSWORD`
2. `JWT_SECRET`
3. `TENANT_MESSAGING_SECRET` (encrypts tenant WhatsApp/email credentials at rest)
4. Sentry values if monitoring is enabled
5. Notification provider keys if email/WhatsApp delivery is enabled

## 4. Deploy Commands

Start:

```bash
npm run prod:up
```

Check:

```bash
npm run prod:ps
npm run prod:logs
```

Stop:

```bash
npm run prod:down
```

## 5. Migrations and Startup

The API container runs Prisma migrations on boot via `backend/docker-entrypoint.sh` when:

```env
RUN_DB_MIGRATIONS=true
```

For zero-downtime multi-replica setups, run migrations as a separate release job and set:

```env
RUN_DB_MIGRATIONS=false
```

## 6. Network/Security Notes

1. Only `gateway` publishes a host port.
2. `db` is on internal network `app` only.
3. API base URL for browser calls is injected at web build time via `NEXT_PUBLIC_API_URL` (default `/api`).
4. Set TLS at your cloud load balancer/reverse proxy in front of `gateway`.

## 7. Health Endpoints

1. API health: `GET /health`
2. Compose health checks are configured for `api`, `web`, and `db`.

## 8. External Notification Channels

In-app notifications are always persisted in DB. Optional external channels can be enabled:

1. Email (`NOTIFICATIONS_EMAIL_ENABLED=true`)
   - `resend` mode:
     - `NOTIFICATIONS_EMAIL_MODE=resend`
     - `NOTIFICATIONS_RESEND_API_KEY`
     - `NOTIFICATIONS_EMAIL_FROM`
   - `webhook` mode:
     - `NOTIFICATIONS_EMAIL_MODE=webhook`
     - `NOTIFICATIONS_EMAIL_WEBHOOK_URL`
2. WhatsApp (`NOTIFICATIONS_WHATSAPP_ENABLED=true`)
   - `meta` mode:
     - `NOTIFICATIONS_WHATSAPP_MODE=meta`
     - `NOTIFICATIONS_WHATSAPP_TOKEN`
     - `NOTIFICATIONS_WHATSAPP_PHONE_NUMBER_ID`
   - `webhook` mode:
     - `NOTIFICATIONS_WHATSAPP_MODE=webhook`
     - `NOTIFICATIONS_WHATSAPP_WEBHOOK_URL`
