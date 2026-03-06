# VMOneHub DNS and Subdomain Mapping Sheet

Use this sheet for domain cutover to Traefik.

## 1. Target Endpoints

- Production public IPv4: `<PRODUCTION_SERVER_IPV4>`
- Staging public IPv4: `<STAGING_SERVER_IPV4>`
- Optional IPv6: `<SERVER_IPV6>`
- Recommended DNS TTL during cutover: `300`

## 2. Production Records (`vmonehub.com`)

All records below should point to the production server running Traefik.

| Host | Type | Value | Route Target |
| --- | --- | --- | --- |
| `vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` (redirect to `www`) |
| `www.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `billx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmbillx` |
| `admin.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `admin-panel` |
| `sales.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `sales-panel` |
| `api.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `identity-service` and `billing-service` path routes |
| `erp.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `erp-service` |

Future suite subdomains already routed to root site in Traefik labels:

| Host | Type | Value | Route Target |
| --- | --- | --- | --- |
| `taskx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `fleetx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `matrix.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `inventoryx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `cabx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `crmx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `hrx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `deskx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `healthx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `splitx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `aibotx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `realityx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |
| `trackx.vmonehub.com` | `A` | `<PRODUCTION_SERVER_IPV4>` | `vmonehub-root` |

## 3. Staging Records (`staging.vmonehub.com`)

All records below should point to the staging server running Traefik.

| Host | Type | Value | Route Target |
| --- | --- | --- | --- |
| `staging.vmonehub.com` | `A` | `<STAGING_SERVER_IPV4>` | `vmonehub-root` (redirect to `www`) |
| `www.staging.vmonehub.com` | `A` | `<STAGING_SERVER_IPV4>` | `vmonehub-root` |
| `billx.staging.vmonehub.com` | `A` | `<STAGING_SERVER_IPV4>` | `vmbillx` |
| `admin.staging.vmonehub.com` | `A` | `<STAGING_SERVER_IPV4>` | `admin-panel` |
| `sales.staging.vmonehub.com` | `A` | `<STAGING_SERVER_IPV4>` | `sales-panel` |
| `api.staging.vmonehub.com` | `A` | `<STAGING_SERVER_IPV4>` | `identity-service` and `billing-service` path routes |
| `erp.staging.vmonehub.com` | `A` | `<STAGING_SERVER_IPV4>` | `erp-service` |

Recommended staging records for future suite validation:

- `taskx.staging.vmonehub.com`
- `fleetx.staging.vmonehub.com`
- `matrix.staging.vmonehub.com`
- `inventoryx.staging.vmonehub.com`
- `cabx.staging.vmonehub.com`
- `crmx.staging.vmonehub.com`
- `hrx.staging.vmonehub.com`
- `deskx.staging.vmonehub.com`
- `healthx.staging.vmonehub.com`
- `splitx.staging.vmonehub.com`
- `aibotx.staging.vmonehub.com`
- `realityx.staging.vmonehub.com`
- `trackx.staging.vmonehub.com`

Use `A -> <STAGING_SERVER_IPV4>` for each.

## 4. Verification Commands

Run after DNS update:

```bash
dig +short vmonehub.com
dig +short www.vmonehub.com
dig +short billx.vmonehub.com
dig +short admin.vmonehub.com
dig +short sales.vmonehub.com
dig +short api.vmonehub.com
dig +short erp.vmonehub.com
```

Run route checks on server after deploy:

```bash
curl -H "Host: www.vmonehub.com" http://127.0.0.1/
curl -H "Host: billx.vmonehub.com" http://127.0.0.1/
curl -H "Host: admin.vmonehub.com" http://127.0.0.1/
curl -H "Host: sales.vmonehub.com" http://127.0.0.1/
curl -H "Host: erp.vmonehub.com" http://127.0.0.1/health
```

## 5. Cutover Order

1. Reduce DNS TTL to `300`.
2. Deploy stack and verify Traefik routes.
3. Update production DNS records.
4. Confirm route and health checks.
5. Disable Nginx only after successful checks.

