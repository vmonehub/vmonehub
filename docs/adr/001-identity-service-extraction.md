# ADR-001: Identity Service Extraction Strategy

**Status:** Accepted — Deferred (Not Yet Implemented)
**Date:** August 2026
**Decision Makers:** Architecture Review Board

## Context

VM One Hub is a NestJS monolith. The Authentication module (AuthModule) handles login, token issuance, RBAC, and session management. A previous analysis proposed extracting this into a standalone NestJS Microservice.

## Decision

**Defer** the extraction of AuthModule into a standalone microservice.

## Rationale (ARB Challenge Results)

| Question | Answer |
|----------|--------|
| Problem proven? | No. Auth is not a performance bottleneck. |
| More complex? | Yes. Requires Redis transport, distributed tracing across service boundaries, and mTLS. |
| Simpler alternative? | Yes. Strict NestJS Module boundaries with no cross-module service injection. |
| Increases operational cost? | Yes. Requires separate deployment, health monitoring, and rollout coordination. |
| Data consistency problems? | Yes. Token invalidation and session state become distributed. |
| Makes local dev harder? | Yes. 4+ services must run simultaneously for auth to work. |
| Can support 100x growth as monolith? | Yes. Horizontal scaling of the API pod handles 100x. |

## What Will Be Done Instead

1. **Enforce Module Boundary:** `AuthModule` exports only `AuthService` and `JwtModule`. No other module may import `PrismaService` and perform auth-related queries directly.
2. **Stateless JWTs:** Context embedded in token payload — no per-request DB or Redis lookup.
3. **JTI Revocation Blocklist:** Redis used only for explicitly revoked tokens (logout/force-signout).
4. **Horizontal scaling:** The API container scales out; all instances share Redis for the blocklist.

## Trigger for Revisiting

Extract Identity as a microservice ONLY when:
- AuthModule is responsible for >20% of total API response time (measured by OpenTelemetry)
- Team size exceeds 10 engineers working concurrently on auth and business domains
- Regulatory requirement mandates physical isolation of identity data (e.g. SOC2 Type II)

## Migration Path (When Triggered)

1. Add `@MessagePattern()` decorators to `AuthController` methods
2. Create a NestJS Microservice bootstrap (`main.identity.ts`)
3. Deploy as a sibling container behind the same ALB with path-based routing
4. Update API gateway routing rules: `/v1/auth/**` → identity service
