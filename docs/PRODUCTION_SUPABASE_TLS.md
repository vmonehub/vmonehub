# Production Setup (Nginx + Certbot + Supabase)

This setup uses:

1. `web` + `api` containers
2. `Supabase` as managed PostgreSQL
3. `nginx` as reverse proxy
4. `certbot` for Let's Encrypt certificates

## 1. DNS Prerequisite

Before running Certbot, your domain must point to this server:

1. Add an `A` record: `DOMAIN -> <your server public IP>`
2. Wait for DNS propagation

## 2. Supabase Connection Strings

Get both URLs from Supabase project settings:

1. `DATABASE_URL`: pooled connection (runtime)
2. `DIRECT_URL`: direct connection (migrations)

In Prisma deployments, this split avoids pooler issues during migrations.

## 3. Prepare Environment

From repo root:

```bash
cp .env.supabase.example .env.supabase
```

Set at minimum in `.env.supabase`:

1. `DOMAIN`
2. `LETSENCRYPT_EMAIL`
3. `DATABASE_URL`
4. `DIRECT_URL`
5. `JWT_SECRET`
6. `TENANT_MESSAGING_SECRET` (encrypts tenant channel credentials)
7. Notification provider keys (only if enabling email/WhatsApp channels)

Keep:

```env
NGINX_TEMPLATE=bootstrap.conf.template
```

for the first certificate request.

## 4. Start HTTP Bootstrap Stack

```bash
npm run prod:supabase:http:up
```

This serves your app on HTTP and exposes Certbot challenge path.

## 5. Issue First TLS Certificate

```bash
npm run prod:supabase:cert:init
```

This writes certificates into Docker volume `letsencrypt`.

## 6. Enable TLS Gateway

```bash
npm run prod:supabase:tls:up
```

This starts gateway using `infra/nginx/templates/tls.conf.template`.

Verify:

1. `https://<DOMAIN>`
2. `https://<DOMAIN>/api/health`

## 7. Renewal

Run renew periodically (cron or CI runner):

```bash
npm run prod:supabase:cert:renew
npm run prod:supabase:gateway:reload
```

Suggested schedule: monthly.

## 8. Operations

1. Status: `npm run prod:supabase:ps`
2. Logs: `npm run prod:supabase:logs`
3. Stop: `npm run prod:supabase:down`

## 9. Files Used

1. `docker-compose.prod.supabase.yml`
2. `infra/nginx/templates/bootstrap.conf.template`
3. `infra/nginx/templates/tls.conf.template`
4. `.env.supabase.example`

## 10. Notification Channels (Optional)

The app always stores in-app notifications in DB. Optional outbound delivery:

1. Email
   - `NOTIFICATIONS_EMAIL_ENABLED=true`
   - `NOTIFICATIONS_EMAIL_MODE=resend` with:
     - `NOTIFICATIONS_RESEND_API_KEY`
     - `NOTIFICATIONS_EMAIL_FROM`
   - or `NOTIFICATIONS_EMAIL_MODE=webhook` with:
     - `NOTIFICATIONS_EMAIL_WEBHOOK_URL`
2. WhatsApp
   - `NOTIFICATIONS_WHATSAPP_ENABLED=true`
   - `NOTIFICATIONS_WHATSAPP_MODE=meta` with:
     - `NOTIFICATIONS_WHATSAPP_TOKEN`
     - `NOTIFICATIONS_WHATSAPP_PHONE_NUMBER_ID`
   - or `NOTIFICATIONS_WHATSAPP_MODE=webhook` with:
     - `NOTIFICATIONS_WHATSAPP_WEBHOOK_URL`
