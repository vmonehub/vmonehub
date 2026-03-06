# Mobile Apps

Separate mobile app tracks:
- `apps/vmbillx-mobile` (existing billing mobile app)
- `apps/sales-mobile` (new sales app scaffold)
- `apps/vmtaskx-mobile` (future app scaffold)

Global auth contract for all mobile apps:
- `POST /auth/login` with `{ email, password, portal: "mobile" }`
- `POST /auth/switch-tenant` with `{ tenantId }` to switch active tenant
- `GET /auth/session` to fetch latest tenant/app access context
