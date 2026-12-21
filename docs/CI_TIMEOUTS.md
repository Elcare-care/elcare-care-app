# CI Job Timeout Policy

Every long-running job in this repository declares an explicit
`timeout-minutes`. GitHub's default is 360 minutes — far beyond any legitimate
run here — so an unbounded job does not fail visibly when it hangs; it holds a
runner for up to six hours and delays failure detection. This document lists
the bound for every workflow/job, why each differs from the default (or from
its neighbours), and what evidence survives when a timeout fires.

Related: [`docs/ci-artifacts.md`](./ci-artifacts.md) (artifact retention),
[`docs/SBOM.md`](./SBOM.md) (SBOM jobs), [`docs/RELEASE_VERIFICATION.md`](./RELEASE_VERIFICATION.md)
(release job).

## Bounds and rationale

| Workflow | Job | `timeout-minutes` | Why this value |
|---|---|---|---|
| `ci.yml` | `check` | 45 | Rust toolchain install plus release-profile WASM builds for six contracts, full workspace `cargo test`, and the conformance suite. A cold cargo cache dominates; warm runs finish well below the bound. Higher than the node-only gates below because it is the only job that compiles Rust. |
| `ci.yml` | `contract-error-coverage` | 10 | Node-only file parsing; no toolchain installs. |
| `ci.yml` | `event-schema-lint` | 10 | Node-only file parsing. |
| `ci.yml` | `migration-safety` | 15 | Full-history checkout plus git diff plus shell SQL linting; the work is I/O-bound, and 15 minutes leaves room for a slow fetch-depth-0 clone. |
| `ci.yml` | `config-validation` | 20 | `npm ci` plus a build of `packages/config` before validation runs; includes lockfile install time, unlike the parsing-only gates at 10. |
| `ci.yml` | `advisory-exceptions` | 10 | Node-only file parsing. |
| `ci.yml` | `contract-network-consistency` | 10 | Node-only file parsing. |
| `indexer-tests.yml` | `unit-tests` | 30 | Root-level `npm ci` (workspaces), Prisma client generation, several vitest suites plus the coverage run plus `tsc --noEmit`. Longer than the 10-minute gates because two full Node toolchain steps precede the tests. |
| `e2e-wallet-failure-matrix.yml` | `wallet-failure-matrix` | 45 | `npm ci` at the root, config package build, `npx playwright install --with-deps chromium` (large download), then the matrix. The browser download is why this exceeds the indexer unit-test bound. |
| `release-verifier-tests.yml` | `verifier-tests` | 15 | Offline bash suites using stub executables; no network, no installs beyond checkout. |
| `contract-threat-model-gate.yml` | `threat-model-check` | 10 | Git diff and grep only. |
| `secret-scan.yml` | `gitleaks` | 30 | The weekly scheduled scan walks full commit history (checkout `fetch-depth: 0`); PR-scope runs are much shorter but share the bound so the scheduled path is what the number is sized for. |
| `secret-scan.yml` | `gitleaks-docker-context` | 15 | One gitleaks binary download plus a `--no-git` filesystem scan of `indexer/`. |
| `sbom.yml` | `sbom-frontend` | 15 | `npx` tool fetch plus SBOM generation; no dependency install. |
| `sbom.yml` | `sbom-indexer` | 15 | Same shape as the frontend job. |
| `sbom.yml` | `sbom-contracts` | 25 | Rust toolchain setup plus `cargo metadata --locked` (lockfile resolution, not a full build) plus the Node transform. |
| `sbom.yml` | `sbom-docker` | 30 | Builds the real indexer image and runs syft against it; the image build dominates. Kept below the load-test bound because the load-test image build also runs migrations, seeding, and k6. |
| `sbom.yml` | `sbom-attach-and-check` | 15 | Artifact download plus Node freshness/commit-binding checks plus optional `gh` release attach and keyless attestation. |
| `release.yml` | `release` | 60 | Builds every artifact class in one job — six release-profile WASM builds, the ABI package build, the Next.js production build, the indexer image build, checksums, keyless signing, and (on a tag) the post-deploy smoke route matrix. This is deliberately the largest bound in the repository; anything that fits inside CI jobs individually cannot be assumed to fit a fraction of their sum when serialized. |
| `load-tests.yml` | `load-test` | 60 | Short mode ~15 min, soak ~50 min; 60 is the documented upper bound covering the nightly soak. |
| `mutation-tests.yml` | `mutation-pr` | 45 | Targeted (changed-file) mutation runs plus `cargo install cargo-mutants`. |
| `mutation-tests.yml` | `mutation-full` | 90 | Nightly full-workspace mutation analysis; the longest analysis job, exceeding the PR-mode bound because every module in `mutants.toml` is mutated. |
| `mutation-tests.yml` | `mutation-file` | 60 | Single-file manual runs sit between the targeted and full bounds. |
| `db-backup.yml` | `backup` | 30 | Dump, encrypt, and upload of the production database. |
| `db-backup.yml` | `verify-restore` | 30 | Decrypt plus restore plus read checks against a disposable Postgres service. |
| `post-deploy-smoke.yml` | `health-gate` | 10 | HTTP checks against live endpoints; the gate script itself uses `GATE_TIMEOUT_SECONDS=120` per probe, so 10 minutes bounds retries and script overhead only. |

The live-E2E suite has no scheduled workflow (it needs network credentials and
a real Stellar testnet deploy), so its time budgets are documented for local
runs in [`scripts/live-e2e/README.md`](../scripts/live-e2e/README.md) rather
than expressed as `timeout-minutes`.

## What survives a timeout

A timeout cancels the job like any other failure, so diagnosis depends on what
was already emitted or uploaded:

- **Job logs** — steps that completed before cancellation keep their logs in
  the Actions run view, including the step that was mid-flight; this is the
  primary evidence for distinguishing a hang from a slow build.
- **Artifacts uploaded with `if: always()`** — the release workflow uploads
  partial `release-artifacts` whenever the job fails or is cancelled, the SBOM
  jobs upload their generated SBOM and meta files per job, the indexer
  coverage report, Playwright wallet-matrix report, mutation output, load-test
  results, and health-gate report all use `if: always()` too. Retention periods
  are governed by [`docs/ci-artifacts.md`](./ci-artifacts.md) and
  [`docs/reliability/ci-artifact-retention-policy.md`](./reliability/ci-artifact-retention-policy.md).
- **No release-side effects on a timed-out release job** — signing and the
  GitHub Release publish happen after the artifact upload; a cancellation
  before those steps leaves no partially signed release. If cancellation lands
  after `verify-artifact.sh`-covered assets were published, the existing
  verification procedure in [`docs/RELEASE_VERIFICATION.md`](./RELEASE_VERIFICATION.md)
  still applies unchanged.

When adding a step that produces diagnostic output (build logs, container
logs, test reports), upload it with `if: always()` rather than on the success
path only, so a timeout leaves actionable material rather than a bare
"job cancelled" marker.

## Review rule

A new job, or a job whose work grows (extra build target, heavier suite),
must set or raise `timeout-minutes` in the same change, with a one-line
comment naming the dominant cost. If a bound is exceeded regularly on
legitimate runs, raise it with the measured run time recorded here — do not
remove the bound to make the failures go away.
