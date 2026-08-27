# ADR-002: Tenant Isolation — RLS vs. Application-Level Extension

**Status:** Accepted — Application-Level Extension Implemented
**Date:** August 2026
**Decision Makers:** Architecture Review Board

## Context

VM One Hub stores all tenant data in a shared PostgreSQL database with `tenantId` as a discriminator column. A previous analysis proposed enabling PostgreSQL Row-Level Security (RLS) on tenant-scoped tables.

## Decision

**Use Prisma Client Extensions** for tenant isolation. Do not enable PostgreSQL RLS.

## Rationale

| Factor | PostgreSQL RLS | Prisma Client Extension (chosen) |
|--------|---------------|----------------------------------|
| Complexity | High — session variables, connection lifecycle management | Low — applied at service injection level |
| PgBouncer compatibility | Broken — RLS session variables don't survive connection pooling | Full — no session variable dependency |
| Debuggability | Poor — must inspect DB role/session state | Excellent — interceptor is plain TypeScript |
| Performance impact | Can degrade query planner | Negligible — WHERE clause injection |
| Application correctness | Enforced at DB level (defense-in-depth) | Enforced at ORM level |
| Test coverage | Requires DB-level testing | Unit testable with mock clients |

## Implementation

`TenantPrismaService.forTenant(tenantId)` returns a Prisma client extended to auto-inject `tenantId` into:
- `findMany`, `findFirst`, `count`, `aggregate` — WHERE clause
- `create`, `createMany` — data payload
- `update`, `updateMany`, `delete`, `deleteMany` — WHERE clause

`TENANT_SCOPED_MODELS` in `tenant-prisma.service.ts` defines which Prisma models are tenant-scoped. Adding a new model to this set is the only configuration required to protect new domain models.

## Security Posture

- Platform-level queries (User, Tenant, Plan) must use `PrismaService` directly — this is intentional.
- All business domain queries must use `TenantPrismaService.forTenant()` — enforced via code review.
- A future lint rule can detect direct use of `PrismaService` in tenant-scoped service files.

## Trigger for Revisiting

Enable RLS as a secondary layer ONLY if:
- SOC2 Type II or GDPR audit explicitly requires DB-level isolation
- A pen test demonstrates that the Prisma extension can be bypassed in practice
