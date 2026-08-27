# Environment Layout

- `global/`: environment-wide settings per deployment target.
- `services/`: per-service runtime settings.
- Template files are committed as `*.example.env`.
- Runtime `*.env` files are gitignored to prevent secret leakage.
- For frontend apps, `NEXT_PUBLIC_*` must be browser-reachable values.
  - Use `NEXT_PUBLIC_API_URL=/api` for same-domain Traefik routing.
  - Do not use Docker service names (`http://erp-service:4000`) in `NEXT_PUBLIC_*`.
- Web app service envs include:
  - `vmonehub-root.env`
  - `vmbillx.env`
  - `admin-panel.env`
  - `sales-panel.env`
- Waitlist persistence keys:
  - `vmonehub-root.env` -> `WAITLIST_API_URL`, `WAITLIST_API_KEY`
  - `erp.env` -> `WAITLIST_API_KEY`
- ERP file uploads:
  - `env/services/erp.env` controls `FILE_STORAGE_DRIVER` and the `AWS_*` storage variables.
  - Use `FILE_STORAGE_DRIVER=local` for local workspaces so `/uploads/*` is served by ERP.
  - Use `NODE_ENV=production` with `FILE_STORAGE_DRIVER=s3` for production so invoice and PO attachments go to S3.

Create runtime env files from templates:

```bash
cp env/global/global.staging.example.env env/global/global.staging.env
cp env/global/global.production.example.env env/global/global.production.env
for f in env/services/*.example.env; do cp "$f" "${f%.example.env}.env"; done
```

Use the global env file with Compose:

```bash
docker compose --env-file env/global/global.staging.env -f infrastructure/docker/docker-compose.yml up -d --build
```
