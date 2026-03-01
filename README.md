# VMark Ledger

VMark Ledger is a multi-tenant billing platform with three deployable layers:

1. Web app (`web/`, Next.js)
2. API server (`backend/`, NestJS + Prisma)
3. Database (`PostgreSQL`)

## Local Development

Prerequisites:

1. Node.js 20+
2. Docker

Start only infra (database + redis):

```bash
npm run db:up
```

Run web + api in watch mode:

```bash
npm run dev
```

Default local endpoints:

1. Web: `http://localhost:3000`
2. API: `http://localhost:4000`
3. API health: `http://localhost:4000/health`

## Production Topology (Docker Compose)

Production compose file: `docker-compose.prod.yml`

Services:

1. `gateway` (nginx): only public entrypoint
2. `web` (Next.js container): internal service on `3000`
3. `api` (NestJS container): internal service on `4000`
4. `db` (Postgres): private internal network only

`db` is not published to host ports and is reachable only from `api`.

### Deploy

1. Create env file:

```bash
cp .env.production.example .env.production
```

2. Edit `.env.production` with secure secrets (`JWT_SECRET`, `POSTGRES_PASSWORD`, etc.).
3. Bring up production stack:

```bash
npm run prod:up
```

4. Check status/logs:

```bash
npm run prod:ps
npm run prod:logs
```

5. Shutdown:

```bash
npm run prod:down
```

## CI

Separate CI workflows are configured for:

1. API: `.github/workflows/backend-ci.yml`
2. Web: `.github/workflows/web-ci.yml`

## Docs

1. `docs/PRODUCTION_SETUP.md`
2. `docs/PRODUCTION_SUPABASE_TLS.md`
3. `docs/STAGING_SETUP.md`
4. `docs/ERROR_MONITORING_SETUP.md`
