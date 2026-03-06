# VMOneHub TLS and Traefik Certificate Checklist

Use this checklist before production cutover.

## 1. Current Platform Context

- Traefik static config is at `infrastructure/traefik/traefik.yml`.
- Dynamic middleware config is at `infrastructure/traefik/dynamic.yml`.
- Main routes are in `infrastructure/docker/docker-compose.yml` labels.

## 2. Prerequisites

- Ports `80` and `443` open on server security groups/firewall.
- DNS records from `docs/CUTOVER_DNS_SUBDOMAIN_MAPPING.md` resolve to Traefik server.
- Email for ACME issuer decided: `<ACME_EMAIL>`.

## 3. Configure ACME Storage

Create secure ACME storage file on the deploy host:

```bash
mkdir -p infrastructure/traefik
touch infrastructure/traefik/acme.json
chmod 600 infrastructure/traefik/acme.json
```

Add mount in Traefik service if not present:

```yaml
volumes:
  - ../traefik/acme.json:/acme.json
```

## 4. Enable Certificate Resolver (Traefik)

Update `infrastructure/traefik/traefik.yml` to include ACME resolver:

```yaml
certificatesResolvers:
  letsencrypt:
    acme:
      email: ${ACME_EMAIL}
      storage: /acme.json
      httpChallenge:
        entryPoint: web
```

Recommended HTTP to HTTPS redirection in static config:

```yaml
entryPoints:
  web:
    address: ":80"
    http:
      redirections:
        entryPoint:
          to: websecure
          scheme: https
  websecure:
    address: ":443"
```

## 5. Enable TLS per Router

For each public router label in compose:

- set `entrypoints=websecure`
- set `tls=true`
- set `tls.certresolver=letsencrypt`

Routers to cover:

- `vmonehub-root-www`
- `vmbillx`
- `admin-panel`
- `sales-panel`
- `identity`
- `billing`
- `erp`
- `invoice`
- `analytics`

## 6. Deploy and Validate Certificates

Deploy:

```bash
bash infrastructure/scripts/remote/deploy-platform.sh production
```

Validate certificate and chain:

```bash
openssl s_client -connect www.vmonehub.com:443 -servername www.vmonehub.com </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates
```

Validate HTTPS endpoints:

```bash
curl -I https://www.vmonehub.com
curl -I https://billx.vmonehub.com
curl -I https://admin.vmonehub.com
curl -I https://sales.vmonehub.com
curl -I https://erp.vmonehub.com/health
```

## 7. Post-Cutover Checks

- `https://vmonehub.com` redirects to `https://www.vmonehub.com`.
- `Strict-Transport-Security` header is present.
- ACME certificate renewal path is working (check Traefik logs).
- Nginx is disabled only after successful HTTPS checks.

## 8. Rollback

If HTTPS checks fail:

1. Re-enable Nginx:
```bash
sudo systemctl enable nginx && sudo systemctl start nginx
```
2. Restore previous Traefik config commit.
3. Re-run deploy after fix.

