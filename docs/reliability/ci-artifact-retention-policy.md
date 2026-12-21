# CI Artifact Retention Policy

**Issue:** [#1122](https://github.com/Elcare-care/elcare-care-app/issues/1122)  
**Category:** Reliability, Security, and Operations  
**Owner:** DevOps Lead  
**Last updated:** 2026-12-22

---

## Purpose

Build logs, SBOMs, test reports, and other workflow artifacts need consistent retention periods and clear access controls. Without a written policy, artifacts either accumulate indefinitely (storage cost, compliance risk) or are deleted before they are needed for incident review or regulatory audit. This document inventories all `actions/upload-artifact` calls across the CI workflows, records the current retention settings, and defines the review and cleanup policy.

---

## Artifact Category Matrix

The table below assigns every artifact category a retention period, owner, access tier, prohibited contents, and cleanup behavior. Use it when adding a new `upload-artifact` step or auditing an existing one.

| Category | Canonical examples | Retention | Owner | Access | Prohibited contents | Cleanup |
|---|---|---|---|---|---|---|
| **Test reports** | `indexer-coverage`, `wallet-failure-matrix-report`, mutation reports | 14 days | DevOps Lead | Repo read | No secrets, no DB URLs, no PII | GitHub auto-expires; download before expiry if needed for an active incident |
| **Screenshots / visual diffs** | Playwright screenshots on failure | 14 days | Frontend Lead | Repo read | No wallet private keys, no env vars | GitHub auto-expires |
| **Build / job logs** | Partial builds uploaded via `if: always()`, timeout-cancelled step output | 90 days | DevOps Lead | Repo read | No `STELLAR_SECRET_KEY`, no full `.env` files | GitHub auto-expires; never delete a log while an incident is open |
| **WASM binaries** | `collection_nft_erc721.wasm`, `soroban_marketplace.wasm` | 90 days (workflow artifact); permanent (GitHub Release asset) | Release Lead | Repo read | No deployer keys baked into binary | GitHub auto-expires workflow artifact; Release Lead manages Release assets |
| **ABI** | `abi.json`, `contract-abi-dist.tar.gz` | 90 days (workflow artifact); permanent (Release asset) | Release Lead | Repo read | No addresses from production `.env` | Same as WASM |
| **SBOM** | `sbom-*.cdx.json`, `sbom-*.meta.json`, `SBOM_CHECKSUMS` | 90 days (PR/manual); permanent (Release asset) | Security Lead (Release Lead for tag attachment) | Repo read | No secrets — SBOMs list package names and versions only | GitHub auto-expires non-release artifacts; Release assets retained until release is deleted |
| **Release evidence** | `PROVENANCE.json`, `SHA256SUMS`, `SHA256SUMS.bundle`, `SMOKE_MATRIX_REFERENCE.txt` | 90 days (workflow artifact); permanent (Release asset) | Release Lead | Repo read | No `OPERATOR_TOKEN`, no `DATABASE_URL` with credentials, no private key material | Permanent on GitHub Release; workflow artifact auto-expires |
| **Deployment / health gate reports** | `health-gate-report-<run_id>` | 30 days | DevOps Lead | Repo read | No bearer tokens in report body | GitHub auto-expires; download before expiry if the run maps to an open incident |
| **Load test results** | `load-test-results-<run_id>` | 30 days | Backend Lead | Repo read | No RPC URLs with embedded credentials | GitHub auto-expires |
| **Encrypted DB backups** | `db-backup-<run_id>` | 90 days | Backend Lead | Repo read (key held separately) | Backup file is AES-256-CBC encrypted; the key must never appear in the same artifact | Quarterly review: backups older than 90 days confirmed auto-expired; restore drill log retained separately |

### Prohibited contents — absolute rules

Regardless of category or retention period, **no artifact may contain**:

- Any private key (`S…` Stellar secret key, PEM private key, SSH private key)
- A full production environment file (`.env.production`, `.env` with live credentials)
- Bearer tokens, API keys, or secrets that grant runtime access to production infrastructure
- Database connection strings that include credentials (`postgresql://user:password@host/db`)

If an artifact is accidentally uploaded with any of the above, delete it immediately via **Actions → workflow run → artifact → Delete**, rotate the exposed credential, and open a security incident per [INCIDENT_RUNBOOK.md](../INCIDENT_RUNBOOK.md).

---

## Artifact Inventory

### `sbom.yml` — Software Bill of Materials

| Artifact name | Contents | Retention | `if: always()` | Notes |
|---|---|---|---|---|
| `sbom-frontend` | `sbom-frontend.cdx.json`, `sbom-frontend.meta.json` | 90 days | ✅ | Per-component upload; captured even on job failure |
| `sbom-indexer` | `sbom-indexer.cdx.json`, `sbom-indexer.meta.json` | 90 days | ✅ | — |
| `sbom-contracts` | `sbom-contracts.cdx.json`, `sbom-contracts.meta.json` | 90 days | ✅ | — |
| `sbom-docker-indexer` | `sbom-docker-indexer.cdx.json`, `sbom-docker-indexer.meta.json` | 90 days | ✅ | — |
| `sbom-bundle-<sha>` | All four SBOM pairs + `SBOM_CHECKSUMS` (non-tag runs) | 90 days | partial | Skipped on tag pushes; assets go to GitHub Release instead (permanent) |

On `v*` tag pushes, all SBOM and provenance files are attached to the GitHub Release and have no independent retention limit — they persist as long as the release exists.

### `release.yml` — Release Artifacts

| Artifact name | Contents | Retention | `if: always()` |
|---|---|---|---|
| `release-artifacts-<tag>` | Contract WASM files, ABI JSON + tarball, frontend Next.js build tarball, indexer Docker image tarball, `SHA256SUMS` (+`.sig`/`.pem`/`.bundle`), `PROVENANCE.json`, `SMOKE_MATRIX_REFERENCE.txt` | 90 days | ✅ |

On tag runs, artifacts are also attached to the GitHub Release (no independent expiry).

### `ci.yml` — Core CI

No `upload-artifact` steps. Build logs are retained by GitHub Actions default (90 days for logs, not stored as downloadable artifacts).

### `indexer-tests.yml` — Indexer Unit Tests

| Artifact name | Contents | Retention | `if: always()` |
|---|---|---|---|
| `indexer-coverage` | Coverage HTML report + lcov | 90 days | ✅ |

### `e2e-wallet-failure-matrix.yml` — Playwright Reports

| Artifact name | Contents | Retention | `if: always()` |
|---|---|---|---|
| `wallet-failure-matrix-report` | Playwright HTML report directory | 14 days | ✅ |

### `post-deploy-smoke.yml` — Health Gate Reports

| Artifact name | Contents | Retention | `if: always()` |
|---|---|---|---|
| `health-gate-report-<run_id>` | Full stdout/stderr of `health-gate.sh` | 30 days | ✅ |

### `load-tests.yml` — Load Test Results

| Artifact name | Contents | Retention | `if: always()` |
|---|---|---|---|
| `load-test-results-<run_id>` | k6 HTML summary, threshold report, baseline diff | 30 days | ✅ |

### `db-backup.yml` — Database Backups

| Artifact name | Contents | Retention | Notes |
|---|---|---|---|
| `db-backup-<run_id>` | AES-256-CBC encrypted PostgreSQL dump | 90 days | Key held separately; backup file alone is not usable without the key |

### `mutation-tests.yml` — Mutation Test Reports

No `upload-artifact` step confirmed at this writing. If mutation reports are added, apply the **Short-lived test artifacts** retention class (14 days) and add a row here.

---

## Retention Classes

Use the following classes when adding new `upload-artifact` steps. Do not introduce a new retention period without updating this document.

| Class | `retention-days` | Use for |
|---|---|---|
| **Release artifacts** | 90 | SBOMs, release binaries, provenance metadata — anything needed for supply-chain audit or incident forensics |
| **Deployment operations** | 30 | Health gate reports, deploy logs, load test results — needed for post-deploy incident review but not long-term audit |
| **Short-lived test artifacts** | 14 | Playwright reports, mutation reports, screenshots — useful for recent PR review; not needed after a sprint |
| **Temporary debug artifacts** | 7 | One-off diagnostic uploads; must include a comment in the workflow explaining the short lifetime |

---

## Access Controls

GitHub Actions artifacts inherit the repository's access permissions:

- **Private repository:** Only authenticated users with at least Read access can download artifacts.
- **Public repository:** Artifacts are publicly downloadable. Do not upload artifacts that contain secrets, internal IP addresses, or customer data.

Refer to the **Prohibited contents** section above for the absolute rules that apply regardless of repository visibility.

If an artifact is accidentally uploaded with sensitive content, delete it immediately via **Actions → workflow run → artifact → Delete** and rotate any exposed credentials.

---

## Cleanup Policy

### Automated expiry

GitHub deletes artifacts automatically after the `retention-days` value. No manual cleanup is required for artifacts within policy.

### Release artifact review (quarterly)

During the quarterly reliability review, confirm:

1. All `upload-artifact` steps in every workflow file match the retention classes in this document.
2. No new workflow has been added with an undocumented retention period.
3. Artifacts attached to GitHub Releases are audited: releases older than one year that are not the current production version may have their attached artifact files removed if storage is a concern, but the release itself (notes, tag) must remain.
4. No artifact in any retention class violates the prohibited-contents rules.

### Incident artifact retention override

If a workflow run produced artifacts that are needed for an active security incident or regulatory investigation, download them locally before the retention period expires. GitHub does not support extending the retention of an already-uploaded artifact. Record the download location in the incident issue.

---

## Adding a New Artifact

When adding a new `actions/upload-artifact` step to any workflow:

1. Choose the retention class that matches the artifact's purpose.
2. Set `retention-days` explicitly — do not rely on the GitHub default (currently 90 days, but subject to change).
3. Set `if-no-files-found: error` for required artifacts and `if-no-files-found: ignore` for optional reports (such as Playwright reports that are skipped on fast-fail).
4. Use `if: always()` so the artifact is preserved when a job is cancelled or times out (see [CI_TIMEOUTS.md](../CI_TIMEOUTS.md) — "What survives a timeout").
5. Add a row to the inventory table in this document.
6. If the artifact could contain secrets or sensitive data, add a comment in the workflow step explaining why it does not.

Example:

```yaml
- name: Upload test report
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: my-test-report-${{ github.run_id }}
    path: reports/
    retention-days: 14          # Short-lived test artifact — see docs/reliability/ci-artifact-retention-policy.md
    if-no-files-found: ignore
```

---

## Owner and Trigger

**Owner:** DevOps Lead  
**Trigger:** Review this document when a new workflow is added, an existing workflow is modified to add or remove artifact uploads, or the quarterly reliability review is due.  
**Expected output:** This document kept current; all `upload-artifact` steps verified against the retention classes; any out-of-policy artifact steps updated in the workflow YAML.

## Related

- [`docs/CI_TIMEOUTS.md`](../CI_TIMEOUTS.md) — timeout policy, what survives a timeout
- [`docs/SBOM.md`](../SBOM.md) — SBOM format and freshness gate details
- [`docs/RELEASE_VERIFICATION.md`](../RELEASE_VERIFICATION.md) — release artifact signing and verification
- [`docs/secret-inventory.md`](../secret-inventory.md) — every secret classified with storage location and owner
