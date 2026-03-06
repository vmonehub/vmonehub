# VMOneHub GitHub Actions Environment Matrix

This matrix maps required GitHub `Environments`, `Secrets`, and `Variables` for deployment workflow:

- Workflow: `.github/workflows/deploy.yml`
- Branch mapping:
  - `develop` -> `staging`
  - `main` -> `production`

## 1. Required Environments

Create both GitHub Environments:

- `staging`
- `production`

## 2. Secrets Matrix

| Key | Staging | Production | Required | Description |
| --- | --- | --- | --- | --- |
| `STAGING_SSH_HOST` | Yes | No | staging only | Deploy server hostname/IP for staging |
| `STAGING_SSH_USER` | Yes | No | staging only | SSH user for staging deploy |
| `STAGING_SSH_KEY` | Yes | No | staging only | Private SSH key (PEM) for staging |
| `STAGING_SSH_PORT` | Optional | No | optional | SSH port (defaults to `22`) |
| `STAGING_DEPLOY_PATH` | Yes | No | staging only | Absolute path to repo on staging server |
| `PRODUCTION_SSH_HOST` | No | Yes | production only | Deploy server hostname/IP for production |
| `PRODUCTION_SSH_USER` | No | Yes | production only | SSH user for production deploy |
| `PRODUCTION_SSH_KEY` | No | Yes | production only | Private SSH key (PEM) for production |
| `PRODUCTION_SSH_PORT` | No | Optional | optional | SSH port (defaults to `22`) |
| `PRODUCTION_DEPLOY_PATH` | No | Yes | production only | Absolute path to repo on production server |

## 3. Variables Matrix

| Variable | Staging | Production | Required | Description |
| --- | --- | --- | --- | --- |
| `STAGING_DISABLE_NGINX_AFTER_DEPLOY` | Optional | No | optional | `true` to disable Nginx after route validation |
| `PRODUCTION_DISABLE_NGINX_AFTER_DEPLOY` | No | Optional | optional | `true` to disable Nginx after route validation |

Recommended values:

- staging: `STAGING_DISABLE_NGINX_AFTER_DEPLOY=true` only during explicit cutover test
- production: `PRODUCTION_DISABLE_NGINX_AFTER_DEPLOY=true` only during planned cutover

## 4. Server-Side Env Files (Not GitHub Secrets)

Deployment script loads env from files on server:

- `env/global/global.staging.env`
- `env/global/global.production.env`
- `env/services/*.env`

Critical runtime values to rotate before production:

- `POSTGRES_PASSWORD`
- `JWT_SECRET`
- `WAITLIST_API_KEY`

Ensure `WAITLIST_API_KEY` matches both:

- `env/services/erp.env`
- `env/services/vmonehub-root.env`

## 5. Setup Sequence

1. Create `staging` and `production` environments in GitHub.
2. Add secrets from section 2 in matching environment scope.
3. Add optional variables from section 3.
4. Verify deploy path exists and has this repository checked out.
5. Push to `develop` for staging deploy test.
6. Push to `main` for production deploy.

## 6. Quick Validation Commands

After a workflow run, verify on server:

```bash
cd <DEPLOY_PATH>
docker compose --env-file env/global/global.production.env -f infrastructure/docker/docker-compose.yml ps
```

Check deploy script output includes:

- `Completed successfully for staging` or
- `Completed successfully for production`

