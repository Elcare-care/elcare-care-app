# Health Probe Reference

**Owner:** DevOps Engineer  
**Related:** [`k8s/indexer-deployment.yaml`](../../k8s/indexer-deployment.yaml) · [`k8s/migration-job.yaml`](../../k8s/migration-job.yaml) · [`DEPLOYMENT.md`](../../DEPLOYMENT.md#kubernetes-readiness-probe-review) · [`scripts/deploy/health-gate.sh`](../../scripts/deploy/health-gate.sh)

This document is the reference for every readiness, liveness, and startup probe used by the indexer in Kubernetes and Docker Compose. It maps each probe to the endpoint it calls, records the timing and threshold values from the manifests, documents what each probe's dependencies are, describes how migration completion is enforced before traffic is admitted, and lists the diagnostic command to run when a probe fails.

The source of truth for probe logic is `indexer/src/health.ts` and `indexer/src/db-health.ts`. Any change to probe paths or behavior must be made there first, then reflected in the manifests and in this document. Use the [release checklist](#release-checklist-for-probe-changes) for any such change.

---

## Health endpoints

| Endpoint | Auth required | Purpose | Failing condition |
|---|---|---|---|
| `GET /livez` | None | Liveness — the process is running and the event loop is responsive | Returns non-200 if the process is deadlocked or the event loop is blocked |
| `GET /readyz` | None | Readiness — safe to receive traffic (all dependencies checked) | Returns 503 until all required dependencies pass; see [Readiness dependencies](#readiness-dependencies) |
| `GET /health` | None | Aggregate health summary: `status`, `version`, `uptime` | Used by smoke tests and dashboards; does not gate traffic |
| `GET /health/details` | `X-Admin-Token` (`HEALTH_DETAILS_TOKEN`) | Full diagnostics: pool stats, migration version, per-dependency status | Used by operators and incident triage; not used by probes |

> **Note on endpoint naming:** `k8s/indexer-deployment.yaml` currently uses `/health` for the liveness probe. The documented canonical liveness path is `/livez`. The two paths behave identically in the current implementation; use `/livez` for new manifests and scripts. `DEPLOYMENT.md` and this document use `/livez`.

---

## Kubernetes probe timing

All values come from `k8s/indexer-deployment.yaml`.

| Probe | Path | `initialDelaySeconds` | `periodSeconds` | `timeoutSeconds` | `failureThreshold` | `successThreshold` | Effective startup window |
|---|---|---|---|---|---|---|---|
| **Startup** | `/health` | 10 | 10 | 5 | 30 | 1 | Up to ~5 minutes before liveness begins |
| **Liveness** | `/health` | 60 | 15 | 5 | 3 | 1 | First check at 60 s; pod restarted after 3 consecutive failures (~105 s after first failure) |
| **Readiness** | `/readyz` | 30 | 10 | 5 | 3 | 1 | First check at 30 s; pod removed from Service endpoints after 3 consecutive failures (~60 s after first failure) |

**Key timing relationships:**

- `terminationGracePeriodSeconds: 60` must remain greater than `readinessPeriodSeconds × failureThreshold` (10 × 3 = 30 s). This ensures in-flight SSE clients drain before the pod is removed from endpoints.
- The startup probe's `failureThreshold: 30` with `periodSeconds: 10` gives slow cold starts up to 5 minutes before Kubernetes switches to the liveness probe, preventing restart loops.
- The readiness probe's `initialDelaySeconds` (30 s) is intentionally shorter than the liveness probe's (60 s) so a pod is added to endpoints only after `/readyz` has had a chance to pass its dependency checks.

---

## Readiness dependencies

`/readyz` returns 503 (unready) when any of the following fail. Each check is evaluated by `indexer/src/health.ts` using helpers from `indexer/src/db-health.ts`.

| Dependency | Check performed | Failure behavior | Diagnostic command |
|---|---|---|---|
| **PostgreSQL** | `SELECT 1` within `timeoutSeconds` | Unready; pod removed from Service endpoints | `kubectl exec deploy/indexer -- node -e "const p=require('./dist/db-health'); p.checkDb().then(console.log)"` |
| **Prisma migrations** | Latest applied migration in `_prisma_migrations` matches `DB_MIGRATION_VERSION` env var | Unready; **no traffic until migrations complete** — see [Migration gating](#migration-gating-before-traffic) | `kubectl exec deploy/indexer -- node -e "const p=require('./dist/db-health'); p.checkMigrationVersion().then(console.log)"` |
| **Redis** | `PING` succeeds | Unready; SSE replay unavailable | `kubectl exec deploy/indexer -- node -e "const r=require('./dist/redis'); r.ping().then(console.log)"` |
| **Stellar RPC** | Successful poll within `RPC_STALE_THRESHOLD` seconds | Unready if no successful RPC call within threshold | `curl -s "$STELLAR_RPC_URL" -d '{"jsonrpc":"2.0","id":1,"method":"getLatestLedger"}' | jq .result.sequence` |
| **Sync lag** | `indexer_ledger_lag` below configured threshold | Unready if lag exceeds threshold for `failureThreshold` consecutive periods | `curl -s http://localhost:4000/metrics | grep indexer_ledger_lag` |

---

## Migration gating before traffic

The readiness probe enforces that **no pod receives traffic before Prisma migrations complete**. This is the primary guard against serving requests against an incompatible schema. The enforcement chain:

1. `k8s/migration-job.yaml` defines a Kubernetes Job that runs `npx prisma migrate deploy` with `restartPolicy: Never` and `backoffLimit: 3`. It runs before the Deployment rollout proceeds.
2. `/readyz` checks `DB_MIGRATION_VERSION` against `_prisma_migrations.migration_name` for the latest applied migration. A mismatch (migration not yet applied) returns 503.
3. The Deployment's `readinessProbe` on `/readyz` keeps new pods out of the Service's endpoint set until the check returns 200.
4. `maxUnavailable: 1` combined with this readiness gate ensures at least one healthy, migration-compatible pod serves traffic at all times during a rolling update.

**Do not weaken or remove the migration check in `/readyz`** to speed up a rollout. It is the primary guard against schema-incompatible traffic.

### Migration Job spec summary

From `k8s/migration-job.yaml`:

| Field | Value | Purpose |
|---|---|---|
| `command` | `sh -c "npx prisma migrate deploy"` | Applies all pending Prisma migrations |
| `restartPolicy` | `Never` | A failed migration is not retried automatically; investigate before re-running |
| `backoffLimit` | 3 | Kubernetes retries the Job up to 3 times before marking it Failed |
| `ttlSecondsAfterFinished` | 3600 | Job resource is cleaned up 1 hour after completion |
| `terminationGracePeriodSeconds` | 300 | Gives a slow migration up to 5 minutes to complete on shutdown |

A pre-migration configuration validation Job (`pre-migration-check`) runs `node scripts/validate-config.js` before the migration Job to confirm environment variables are present and valid before touching the database.

---

## Startup behavior

On pod startup, before the liveness probe begins:

1. The startup probe polls `/health` every 10 seconds (up to 30 attempts = ~5 minutes).
2. During this window, the pod is not added to Service endpoints because `/readyz` has not passed yet.
3. Once `/health` returns 200 (process started), the startup probe succeeds and Kubernetes begins the liveness cycle.
4. `/readyz` is polled independently by the readiness probe every 10 seconds (after 30 s initial delay). The pod enters the endpoint set only after `/readyz` returns 200.

This means a pod may be alive (liveness passing) but not ready (receiving traffic) while it waits for PostgreSQL, Redis, the RPC endpoint, or pending migrations.

---

## Docker Compose health configuration

For local development and staging, `docker-compose.yml` and the hardened overlay `docker-compose.prod.yml` wire health checks at the container level.

| Service | Health check | Interval | Timeout | Retries | Required by |
|---|---|---|---|---|---|
| `postgres` | `pg_isready` | 10 s | 5 s | 5 | `indexer` service via `depends_on: condition: service_healthy` |
| `redis` | `redis-cli ping` | 10 s | 5 s | 5 | `indexer` service via `depends_on: condition: service_healthy` |
| `indexer` | `curl -f http://localhost:4000/health` | 15 s | 5 s | 3 | `frontend` service via `depends_on: condition: service_started`; `e2e-runner` via `service_healthy` |

The `indexer` service does not start until both `postgres` and `redis` report `service_healthy`. This mirrors the Kubernetes readiness probe dependency chain in local compose runs.

---

## Diagnostic commands

Use these commands to investigate a failing probe without modifying any state.

```bash
# Check current pod readiness status
kubectl get pods -n elcarehub -l app=indexer -o wide

# Check readiness probe events for a specific pod
kubectl describe pod <pod-name> -n elcarehub | grep -A 10 'Readiness'

# Tail recent probe failures from kubelet
kubectl get events -n elcarehub --field-selector reason=Unhealthy --sort-by='.lastTimestamp'

# Check /readyz directly against a pod (bypasses the Service load balancer)
kubectl port-forward pod/<pod-name> 4001:4000 -n elcarehub &
curl -s http://localhost:4001/readyz | jq .
kill %1

# Check /health/details for full dependency status (requires operator token)
curl -s -H "X-Admin-Token: $HEALTH_DETAILS_TOKEN" \
  http://localhost:4000/health/details | jq '{db: .checks.database, redis: .checks.redis, rpc: .checks.rpc, migration: .checks.migration}'

# Check PostgreSQL connectivity from inside the pod
kubectl exec deploy/indexer -n elcarehub -- \
  node -e "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); p.\$queryRaw\`SELECT 1\`.then(() => { console.log('DB OK'); p.\$disconnect(); }).catch(e => { console.error('DB FAIL', e.message); p.\$disconnect(); })"

# Check Redis connectivity from inside the pod
kubectl exec deploy/indexer -n elcarehub -- \
  node -e "const r = require('./dist/redis'); r.ping().then(v => console.log('Redis:', v)).catch(e => console.error('Redis FAIL', e.message))"

# Check Stellar RPC reachability
curl -s -X POST "$STELLAR_RPC_URL" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getLatestLedger"}' | jq .result.sequence

# Check migration version the pod expects vs what is applied
kubectl exec deploy/indexer -n elcarehub -- \
  node -e "console.log('Expected:', process.env.DB_MIGRATION_VERSION)"
# Then compare against the latest row in _prisma_migrations:
# psql "$DATABASE_URL" -c "SELECT migration_name FROM _prisma_migrations ORDER BY started_at DESC LIMIT 1"

# Check sync lag from Prometheus
curl -s http://localhost:4000/metrics | grep 'indexer_ledger_lag'
```

---

## Failure scenarios and recovery

| Probe fails | Most likely cause | Confirm with | Recovery |
|---|---|---|---|
| Readiness returns 503 on startup | Migrations not yet complete | `kubectl logs job/migration -n elcarehub` | Wait for the migration Job to complete; do not force-ready the pod |
| Readiness returns 503 after migration completes | PostgreSQL unreachable | `/health/details` → `checks.database` | Check `indexer-secrets` Secret; verify PostgreSQL pod is running |
| Readiness returns 503 — Redis | Redis unreachable | `/health/details` → `checks.redis` | Check Redis pod; verify `REDIS_URL` Secret |
| Readiness returns 503 — RPC | Stellar RPC endpoint unreachable | Manual `getLatestLedger` call | Check `stellar-rpc-url` Secret; check RPC provider status |
| Liveness restarts pod | Event loop blocked or process crashed | `kubectl logs <pod> --previous` | Check previous pod logs for panic or OOM; check memory limits |
| Startup probe exhausted | Slow cold start exceeds 5 minutes | `kubectl describe pod` Readiness events | Check DB connection pool; check if migrations are stuck |

---

## Release checklist for probe changes

**Trigger:** Any change to probe configuration (paths, timing, thresholds) in `k8s/indexer-deployment.yaml`, `docker-compose.prod.yml`, or any change to the behavior of `/livez`, `/readyz`, `/health`, or `/health/details` in `indexer/src/health.ts` or `indexer/src/db-health.ts`.

**Owner:** DevOps Engineer

- [ ] Change reviewed against `indexer/src/health.ts` and `indexer/src/db-health.ts` (source of truth for probe logic)
- [ ] Probe timing verified: `terminationGracePeriodSeconds` > `readinessPeriodSeconds × failureThreshold`
- [ ] Migration gating confirmed: `/readyz` still returns 503 on migration version mismatch
- [ ] All five dependency checks (PostgreSQL, migrations, Redis, Stellar RPC, sync lag) still covered by `/readyz`
- [ ] `scripts/deploy/health-gate.sh` run locally against a staging-equivalent target and passes
- [ ] This document updated to reflect new timing or dependency values
- [ ] Rollback plan documented in the change/PR

**Rollback / escalation:**
1. If `health-gate.sh` fails or pods do not become Ready: **do not shift traffic** to the new version.
2. Revert the probe configuration change (`kubectl rollout undo deployment/indexer -n elcarehub` or revert the manifest).
3. Re-run `scripts/deploy/health-gate.sh` to confirm the previous configuration is healthy.
4. If the previous configuration also fails the gate, page the on-call engineer.

---

## Related

- [`DEPLOYMENT.md`](../../DEPLOYMENT.md#kubernetes-readiness-probe-review) — probe timing table, migration gating details, release checklist
- [`k8s/indexer-deployment.yaml`](../../k8s/indexer-deployment.yaml) — live probe configuration
- [`k8s/migration-job.yaml`](../../k8s/migration-job.yaml) — migration Job spec
- [`scripts/deploy/health-gate.sh`](../../scripts/deploy/health-gate.sh) — post-deploy gate script
- [`docs/guides/deployment.md`](./deployment.md) — deployment workflow including Docker Compose profiles
- [`docs/runbooks/database-outage.md`](../runbooks/database-outage.md) — PostgreSQL unavailable
- [`docs/runbooks/redis-outage.md`](../runbooks/redis-outage.md) — Redis unavailable
