# Production Setup (VMOneHub Platform)

Production runs with Traefik as the only edge proxy. Nginx must be removed only after route checks pass.

## 1. Required DNS Records

Point these records to production server IP:

- `www.vmonehub.com`
- `vmonehub.com`
- `billx.vmonehub.com`
- `admin.vmonehub.com`
- `sales.vmonehub.com`
- `erp.vmonehub.com`
- `api.vmonehub.com`

## 2. Configure Production Environment

Update:

- `env/global/global.production.env`
- `env/services/*.env`

If missing, copy from templates first:

```bash
cp env/global/global.production.example.env env/global/global.production.env
for f in env/services/*.example.env; do cp "$f" "${f%.example.env}.env"; done
```

Minimum:

- `DOMAIN_BASE=vmonehub.com`
- rotated `POSTGRES_PASSWORD`
- rotated `JWT_SECRET`
- aligned waitlist key between ERP and root app

## 3. Deploy Production

From server:

```bash
bash infrastructure/scripts/remote/deploy-platform.sh production
```

From CI/CD:

- push to `main`
- `.github/workflows/deploy.yml` runs production deploy job

## 4. Safe Nginx Removal

Set GitHub Environment variable before production rollout:

- `PRODUCTION_DISABLE_NGINX_AFTER_DEPLOY=true`

The deploy script then:

1. deploys containers
2. validates Traefik routes
3. stops/disables Nginx only after successful checks
4. re-validates routes after disabling Nginx
5. attempts rollback (`enable/start nginx`) if post-disable checks fail

Manual fallback command:

```bash
sudo systemctl enable nginx && sudo systemctl start nginx
```

## 5. Post-Deploy Verification

```bash
curl -H "Host: www.vmonehub.com" http://127.0.0.1/
curl -H "Host: billx.vmonehub.com" http://127.0.0.1/
curl -H "Host: admin.vmonehub.com" http://127.0.0.1/
curl -H "Host: sales.vmonehub.com" http://127.0.0.1/
curl -H "Host: erp.vmonehub.com" http://127.0.0.1/health
```

## 6. Database Migration for Waitlist

Apply migrations before/with release:

```bash
cd backend
npm run prisma:migrate:deploy
```

This creates `ProductWaitlistLead` and persists root waitlist submissions centrally.
