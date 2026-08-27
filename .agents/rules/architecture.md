---
name: Architectural Change Policy
description: Strict guidelines for proposing and implementing architectural changes in the VM One Hub platform.
---

# Architectural Change Policy

**NEVER** perform large architectural changes automatically.

Before modifying architecture, you must follow this exact 11-step process:

1. **Inspect existing implementation.**
2. **Explain the problem.**
3. **Provide evidence.**
4. **Explain alternatives.**
5. **Explain impact.**
6. **Explain migration strategy.**
7. **Define tests.**
8. **Obtain explicit approval.**
9. **Implement incrementally.**
10. **Run regression tests.**
11. **Re-audit architecture.**

## Core Principles

- Never replace a working architecture merely because another architecture is theoretically better.
- Prefer evolutionary architecture over unnecessary rewrites.
- Preserve backward compatibility whenever reasonably possible.
- **Never introduce microservices, Kubernetes, event buses, service meshes, or additional infrastructure unless there is a demonstrated requirement.**

## Priority Matrix

When making technical decisions, evaluate trade-offs in this strict order of priority:

1. **Correctness**
2. **Security**
3. **Tenant isolation**
4. **Reliability**
5. **Maintainability**
6. **Observability**
7. **Scalability**
8. **Cost**
