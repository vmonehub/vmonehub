# ADR-003: Infrastructure — Kubernetes vs. Managed Container Services

**Status:** Accepted — K8s Deferred, ECS Fargate / Cloud Run Preferred
**Date:** August 2026
**Decision Makers:** Architecture Review Board

## Context

The system is currently deployed via Docker Compose on a single server. A previous analysis proposed migrating to Kubernetes (EKS/GKE).

## Decision

**Do not adopt Kubernetes** at this stage. Target **AWS ECS Fargate** or **Google Cloud Run** as the managed compute layer.

## Rationale

| Factor | Kubernetes | Managed Containers (ECS/Cloud Run) |
|--------|-----------|-----------------------------------|
| Operational complexity | Very High (RBAC, CNI, node pools) | Low (fully managed) |
| Node management | Manual (or Karpenter) | Zero — serverless |
| Cluster upgrade risk | High — node/version incompatibilities | None |
| Local dev experience | Requires Minikube/Kind | Docker Compose (no change) |
| Debugging | Requires kubectl exec, port-forward, telepresence | CloudWatch/Cloud Logging + container exec |
| Cost (idle) | Minimum 3 master nodes | Pay per vCPU-second |
| Scale to 100x | Yes | Yes |
| Multi-tenant isolation | Namespace RBAC complexity | Task/Service level isolation |
| Time to first deployment | Weeks | Hours |

## What Will Be Used Instead

1. **Compute:** AWS ECS Fargate (or Google Cloud Run for stateless containers)
2. **Worker Separation:** Same Docker image, separate ECS Service with `WORKER_MODE=true`
3. **Auto-scaling:** ECS Service Auto Scaling (CPU/Memory target tracking)
4. **Networking:** AWS ALB (Application Load Balancer) for routing + SSL termination
5. **CDN/WAF:** Cloudflare in front of ALB (DDoS, WAF, bot protection)
6. **Database:** AWS RDS PostgreSQL (managed) or Supabase
7. **Redis:** AWS ElastiCache (managed) or Upstash

## Retained from K8s Work

The K8s manifests in `deploy/k8s/` are retained as **reference architecture** and a migration path if the platform grows to require multi-cluster deployments. They are not actively deployed.

## Trigger for Revisiting

Migrate to Kubernetes ONLY when:
- Running >10 distinct microservices with different scaling profiles
- Needing custom scheduling (GPU workloads, spot instance bin-packing)
- Full platform engineering team (>5 DevOps engineers) is available
