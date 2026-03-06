# Error Monitoring Setup

This project now uses a provider switch for monitoring:

- `none` (default)
- `sentry`

You can switch to another platform later by replacing provider implementations in:

- `backend/src/common/monitoring/monitoring.service.ts`
- `apps/vmbillx/src/lib/monitoring/client.ts`

## Backend env

```env
MONITORING_PROVIDER=none
SENTRY_DSN=
SENTRY_ENVIRONMENT=development
SENTRY_RELEASE=
SENTRY_TRACES_SAMPLE_RATE=0
```

## Frontend env

```env
NEXT_PUBLIC_MONITORING_PROVIDER=none
NEXT_PUBLIC_SENTRY_DSN=
NEXT_PUBLIC_SENTRY_ENVIRONMENT=development
NEXT_PUBLIC_SENTRY_RELEASE=
NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE=0
```

## Enable Sentry

1. Install dependencies:
```bash
cd backend && npm install
cd ../apps/vmbillx && npm install
```

2. Set provider vars:
```env
MONITORING_PROVIDER=sentry
NEXT_PUBLIC_MONITORING_PROVIDER=sentry
```

3. Add DSNs for both backend and frontend.

