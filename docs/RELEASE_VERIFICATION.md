# Release Verification

**Owner:** Platform / Release Engineering
**Related:** [`.github/workflows/release.yml`](../.github/workflows/release.yml) ·
[`scripts/release/verify-artifact.sh`](../scripts/release/verify-artifact.sh) ·
[`scripts/deploy/deploy_contract.sh`](../scripts/deploy/deploy_contract.sh) ·
[`versions.toml`](../versions.toml) · [`CHANGELOG.md`](../CHANGELOG.md)

Build badges tell you a workflow passed. They do not tell you that the file
you downloaded is the file the workflow produced. This document describes how
ElcareHub release artifacts are signed and how to independently verify each
one before deploying or promoting it — as a human running one command, or as
a deployment script gating itself automatically.

## What gets signed

Every push of a `v*` tag runs [`release.yml`](../.github/workflows/release.yml),
which builds and signs:

| Artifact | Contents |
|---|---|
| Contract WASM | `collection_nft_erc721.wasm`, `collection_nft_erc1155.wasm`, `lazy_mint_erc721.wasm`, `lazy_mint_erc1155.wasm`, `soroban_marketplace.wasm`, `soroban_launchpad.wasm` — release-profile builds, same `cargo build --target wasm32v1-none --release` commands as CI |
| ABI package | `abi.json` plus `contract-abi-dist.tar.gz` (the compiled `packages/contract-abi` TypeScript output) |
| Frontend build | `frontend-next-build-<tag>.tar.gz` — a tarball of the Next.js `.next` build output |
| Indexer image | `elcarehub-indexer-<tag>.tar` (a `docker save` of the built image) and `image-id.txt` (its local content digest) |
| `SHA256SUMS` | SHA-256 checksums of every artifact above |
| `PROVENANCE.json` | Build environment metadata (below) |

All of these are uploaded to the GitHub Release for the tag.

> **Indexer image note:** No container registry secret is configured for this
> repository, so the workflow builds and signs the image *locally* (via
> `docker save`) rather than pushing it. Once a registry (GHCR, ECR, etc.) is
> wired up, push the same image and re-run `cosign sign` /
> `attest-build-provenance` against the pushed registry digest — that is an
> operator follow-up, not something this workflow does today.

## The two signature mechanisms

Both are **keyless** — backed by Sigstore's public transparency log and
GitHub Actions' ambient OIDC identity token. Neither requires a stored
signing key or a repository secret, so verification never needs a production
credential.

### 1. GitHub build provenance attestations

`release.yml` calls
[`actions/attest-build-provenance@v1`](https://github.com/actions/attest-build-provenance)
on every artifact (all WASM files, `abi.json`, the ABI dist tarball, the
frontend tarball, the indexer image tarball, `SHA256SUMS`, and
`PROVENANCE.json`). This records a Sigstore-backed attestation in GitHub's
attestation store, cryptographically tying each file's digest to:

- this repository,
- the `release.yml` workflow,
- the exact commit and tag that triggered the run.

Verify it with the `gh` CLI (no token needed for a public repo):

```bash
gh attestation verify ./collection_nft_erc721.wasm --repo your-org/elcarehub
```

### 2. cosign keyless signature over SHA256SUMS

`release.yml` also uses
[`sigstore/cosign-installer`](https://github.com/sigstore/cosign-installer)
and `cosign sign-blob --yes` to sign the `SHA256SUMS` file itself, producing
`SHA256SUMS.bundle` (and, for compatibility, `SHA256SUMS.sig` +
`SHA256SUMS.pem`). This is a second, independently-verifiable signature
format over the *same checksums* that cover every artifact — so verifying
`SHA256SUMS` transitively verifies everything it lists.

Verify it with `cosign` in keyless mode, scoped to this repo's release
workflow identity:

```bash
cosign verify-blob \
  --bundle SHA256SUMS.bundle \
  --certificate-identity-regexp '^https://github.com/your-org/elcarehub/\.github/workflows/release\.yml@refs/tags/.*$' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  SHA256SUMS
```

## How an operator verifies a release independently

Prerequisites: `cosign` ([install](https://docs.sigstore.dev/cosign/system_config/installation/)),
`gh` ([install](https://cli.github.com/)), and `sha256sum`/`shasum`.

```bash
# 1. Download every asset from the GitHub Release for the tag you're promoting.
gh release download v1.2.3 --repo your-org/elcarehub --dir ./release-assets

# 2. Run the bundled verification script.
./scripts/release/verify-artifact.sh --dir ./release-assets --repo your-org/elcarehub --tag v1.2.3
```

`verify-artifact.sh` runs, in order, and prints a clear `PASS`/`FAIL` per
check:

1. **Checksums** — every file in `SHA256SUMS` matches the bytes on disk
   (`sha256sum -c --strict`).
2. **cosign** — `SHA256SUMS` verifies against the GitHub Actions OIDC issuer,
   scoped to this repo's `release.yml` workflow (rejects a signature from an
   unrelated repo or workflow).
3. **GitHub attestation** — `gh attestation verify` against every artifact
   file individually.

It exits `0` only if every check passes, and non-zero (with `FAIL` lines) on
any mismatch — safe to use as an automated deployment gate.

### Manual tamper-test (demonstrates detection)

There is no automated test suite for this — it's a one-command manual check,
documented in comments at the top of `verify-artifact.sh` too:

```bash
# 1. Verify a real, unmodified release directory first — confirm it PASSes.
./scripts/release/verify-artifact.sh --dir ./release-assets --repo your-org/elcarehub

# 2. Flip one byte in any artifact.
printf '\x00' | dd of=./release-assets/abi.json bs=1 seek=4 count=1 conv=notrunc

# 3. Re-run. It MUST fail — either at the checksum step (the common case), or
#    at the cosign/attestation step if the tamper also touched SHA256SUMS
#    without a valid re-signature. Either failure path proves detection works.
./scripts/release/verify-artifact.sh --dir ./release-assets --repo your-org/elcarehub
```

## What `PROVENANCE.json` contains

Written by `release.yml` before signing (so it is itself attested and
covered by `SHA256SUMS`):

```jsonc
{
  "source": {
    "repository": "your-org/elcarehub",
    "ref": "refs/tags/v1.2.3",
    "tag": "v1.2.3",
    "commit": "<full sha>",
    "commit_short": "<12-char sha>"
  },
  "build": {
    "workflow": "Release",
    "run_id": "...",
    "run_attempt": "...",
    "run_url": "https://github.com/your-org/elcarehub/actions/runs/...",
    "triggered_by": "push",
    "actor": "...",
    "runner_os": "Linux",
    "runner_arch": "X64",
    "timestamp": "2026-08-25T12:00:00Z"
  },
  "toolchain": {
    "rust": "rustc 1.xx.x (...)",
    "node": "v20.x.x"
  },
  "signing": {
    "mechanisms": [
      "actions/attest-build-provenance (GitHub Sigstore-backed keyless attestation)",
      "cosign sign-blob --yes (Sigstore keyless, GitHub Actions OIDC identity)"
    ],
    "checksum_file": "SHA256SUMS"
  }
}
```

This gives an operator the source revision, build environment, and toolchain
versions without needing to trust anything beyond the signed file itself.

## How deployment enforcement works

[`scripts/deploy/deploy_contract.sh`](../scripts/deploy/deploy_contract.sh)
gates on release verification when an operator is promoting a specific,
downloaded release rather than building fresh from a working tree:

- Set `RELEASE_ARTIFACTS_DIR=/path/to/downloaded/release` (and optionally
  `RELEASE_REPO=owner/repo`, defaults to `your-org/elcarehub`) and the script
  runs `verify-artifact.sh` against that directory **before** building or
  deploying anything. A failed verification aborts the deployment
  (non-zero exit) with no on-chain changes made.
- If `RELEASE_ARTIFACTS_DIR` is unset, the script assumes the common
  testnet-iteration workflow — building directly from source — and skips the
  gate with a printed note. This is not "unverified deployment" in the
  release sense; there is no downloaded release artifact to verify.
- `--skip-verification` bypasses the gate for local/dev debugging only. Using
  it always prints an `UNSAFE` warning to the log.
- Setting `DEPLOY_ENV=production` (or `PRODUCTION=true`) makes verification
  **mandatory**: `RELEASE_ARTIFACTS_DIR` must be set and must pass
  verification, and `--skip-verification` is rejected outright — the script
  exits before touching any prerequisite or building anything.

This mirrors the existing fail-closed style of
[`scripts/deploy/health-gate.sh`](../scripts/deploy/health-gate.sh) (which
gates *post*-deploy traffic shifting on health checks) by adding a
symmetrical *pre*-deploy gate on artifact provenance.

## Release Evidence Index

The release identifier is the pair **`release_id`** ([`versions.toml`](../versions.toml) →
`[release] release_id`) and its **tag** (`v<release_id>`). A reviewer who starts from that
pair alone must be able to reach every evidence category below, or find an explicit
**"Unavailable — reason"** entry. Nothing in this index duplicates secret-bearing release
values (deployer keys, `OPERATOR_TOKEN`, `DATABASE_URL`, webhook URLs); each entry points
at where the non-secret evidence already lives.

### Where each evidence category lives

| Evidence category | Producer | Where it is stored | How a reviewer reaches it from `release_id` / tag |
|---|---|---|---|
| Source commit | `release.yml` → `PROVENANCE.json` (`source.commit`, `source.ref`, `source.tag`) | Release asset `PROVENANCE.json`; also covered by `SHA256SUMS` and attested | `gh release download <tag> --dir ./release-assets && jq .source PROVENANCE.json` |
| Contract versions | [`versions.toml`](../versions.toml) (`[components.contracts.*]`, `[compatibility]`) + on-chain `version()` | Repository at the tag | `git show <tag>:versions.toml`; post-deploy, compare against `stellar contract invoke --id <ID> -- version` |
| ABI | `release.yml` (job: release) → `abi.json`, `contract-abi-dist.tar.gz`; compatibility gate `scripts/abi/check-abi-compatibility.mjs` + baseline `scripts/abi/abi-baseline.json` | Release assets `abi.json`, `contract-abi-dist.tar.gz`; CI run of `ci.yml` | Download release assets; check the entry for `abi.json` in `SHA256SUMS`; CI gate result is on the commit of the tag |
| SBOM | `sbom.yml` (jobs: sbom-frontend, sbom-indexer, sbom-contracts, sbom-docker) + [`scripts/sbom/generate-all.sh`](../scripts/sbom/generate-all.sh) | Release assets `sbom-*.cdx.json` + `sbom-*.meta.json` + `SBOM_CHECKSUMS`; PR/manual runs: workflow artifacts `sbom-*` / `sbom-bundle-<sha>` | See [`docs/SBOM.md`](SBOM.md). Presence of all four SBOMs whose `*.meta.json` `commit` equals the tag commit is a release-blocking requirement |
| Checksums / signatures | `release.yml` → `SHA256SUMS` (+ `.sig`, `.pem`, `.bundle`), GitHub attestations | Release assets; GitHub attestation store | `./scripts/release/verify-artifact.sh --dir ./release-assets --repo <owner>/<repo> --tag <tag>` (all three steps must PASS) |
| Test results | CI workflows: `ci.yml` (build + Rust tests + conformance + gates), `indexer-tests.yml`, `e2e-wallet-failure-matrix.yml`, `release-verifier-tests.yml`; scheduled suites: `mutation-tests.yml`, `load-tests.yml` | GitHub Actions runs scoped to the tagged commit; artifacts retained per [`docs/ci-artifacts.md`](ci-artifacts.md) and [`docs/reliability/ci-artifact-retention-policy.md`](reliability/ci-artifact-retention-policy.md) | `gh run list --workflow ci.yml --commit <tag-commit-sha>` (repeat per workflow); required suites must show success on that commit |
| Deployment transaction | `scripts/deploy/deploy_contract.sh` → `deployed_ids.env` (`MARKETPLACE_CONTRACT_ID`, `MARKETPLACE_WASM_HASH`), `deployed_versions.json` (wasm hash, contract version, git sha, network, timestamp); `scripts/deploy/deploy_launchpad.sh` → `deployed_ids.env` (`LAUNCHPAD_CONTRACT_ID`, `HASH_*`); `post-deploy-smoke.yml` / `release.yml` smoke step → route-matrix report | Local files `scripts/deploy/deployed_ids.env`, `scripts/deploy/deployed_versions.json`, `scripts/live-e2e/artifacts/<timestamp>/`; workflow artifacts `health-gate-report-<run_id>`, release asset `SMOKE_MATRIX_REFERENCE.txt` | Source `scripts/deploy/deployed_versions.json`, pick the entry whose `git_sha` / `deployed_at` matches the release; cross-check `wasm_hash` against the release `SHA256SUMS` row for the same `.wasm` |
| Rollback readiness | This guide's rollback criteria + [`DEPLOYMENT.md`](../DEPLOYMENT.md) "Release Rollback Decision Template" + `.github/RELEASE_TEMPLATE.md` "Rollback Readiness Record" | Release ticket / deployment log / incident record | Every release record and incident record carries the rollback fields: previous release, failing release, affected components, migration constraints, contract/indexer compatibility, support message |

### Unavailable-evidence rules

- An evidence category is recorded as **`Unavailable — <reason>`**, never left blank. A blank
  field is indistinguishable from an oversight; a stated reason is auditable.
- Legitimate reasons include: *manual dispatch run (no tag, so no GitHub Release assets)*,
  *contract deployment ran from a working tree rather than a promoted release (see
  `RELEASE_ARTIFACTS_DIR` unset in `deploy_contract.sh`)*, *`stellar contract install` /
  `deploy` output retains the WASM hash and contract ID but not the submission transaction
  hash — recover it from the RPC node's transaction history for the deployer account around
  `deployed_at`, or re-run the deploy with output capture*.
- Known gaps that currently force an `Unavailable` entry, with their fix path:
  - **Launchpad deployment record**: `deploy_launchpad.sh` writes contract IDs and WASM
    hashes to `deployed_ids.env` but does not append to `deployed_versions.json` — record
    `Unavailable — launchpad entry not present in deployed_versions.json` and use the
    `deployed_ids.env` values plus the release `SHA256SUMS` rows.
  - **Indexer image registry digest**: no container registry is configured (see the indexer
    image note above) — the local `image-id.txt` content digest stands in; a pushed-registry
    digest would replace it once GHCR/ECR is wired up.

### Per-release evidence record (copy into the release ticket)

```markdown
## Release evidence — release_id <N> / tag <vN>

- Source commit: <full SHA>          (source: PROVENANCE.json)
- Contract versions: marketplace <x.y.z> / contract_version <a.b.c>, launchpad <x.y.z>
- ABI: abi.json sha256 <sha>          (source: SHA256SUMS row) — Unavailable — <reason> if absent
- SBOMs: frontend / indexer / contracts / docker-indexer — each <present @ commit <SHA> | Unavailable — <reason>>
- Checksums & signatures: verify-artifact.sh — PASS/FAIL (all three steps)
- Test results: ci.yml <run URL>, indexer-tests.yml <run URL>, e2e-wallet-failure-matrix.yml <run URL>
- Deployment transaction: deployed_versions.json entry <timestamp> (wasm_hash <hash>) — Unavailable — <reason> if none
- Rollback readiness: completed Rollback Readiness Record attached (previous release <vN-1>)
```

## Deployment Evidence Checklist

Copy this checklist into your release ticket or deployment log and fill in each item before promoting artifacts to any environment. Every field references the exact names from `versions.toml` and the scripts above.

### Pre-deploy (verify artifacts before touching any infrastructure)

- [ ] **Tag** being promoted: `v__.__.__`
- [ ] **Release ID** from `versions.toml [release] release_id`: `__`
- [ ] **Marketplace contract_version** from `versions.toml`: `__` (must match `stellar contract invoke --fn version` output after upload)
- [ ] **Indexer version** from `versions.toml [components.indexer]`: `__`
- [ ] **Artifact directory** downloaded from GitHub Release: `./release-assets/`
- [ ] `./scripts/release/verify-artifact.sh --dir ./release-assets --repo your-org/elcarehub --tag v__.__.__` exits 0
  - [ ] Step 1/3 SHA256SUMS: **PASS**
  - [ ] Step 2/3 cosign: **PASS**
  - [ ] Step 3/3 GitHub attestation: **PASS** for each of:
    - [ ] `collection_nft_erc721.wasm`
    - [ ] `collection_nft_erc1155.wasm`
    - [ ] `lazy_mint_erc721.wasm`
    - [ ] `lazy_mint_erc1155.wasm`
    - [ ] `soroban_marketplace.wasm`
    - [ ] `soroban_launchpad.wasm`
    - [ ] `abi.json`
    - [ ] `SHA256SUMS`
    - [ ] `PROVENANCE.json`

### Upload WASMs (run once per network, record hashes)

| Artifact | SHA-256 (from SHA256SUMS) | WASM hash returned by `stellar contract upload` | Network |
|---|---|---|---|
| `soroban_marketplace.wasm` | | | |
| `soroban_launchpad.wasm` | | | |
| `collection_nft_erc721.wasm` | | | |
| `collection_nft_erc1155.wasm` | | | |
| `lazy_mint_erc721.wasm` | | | |
| `lazy_mint_erc1155.wasm` | | | |

- [ ] **Marketplace WASM hash** recorded above matches what `stellar contract upgrade` will use
- [ ] **Launchpad WASM hash** recorded above matches what `stellar contract upgrade` will use

### On-chain verification (run after each contract upgrade)

- [ ] `stellar contract invoke --id $MARKETPLACE_ID -- version` → `"1.1.0"` (matches `versions.toml contract_version`)
- [ ] `stellar contract invoke --id $LAUNCHPAD_ID -- version` → `"1.0.0"` (matches `versions.toml [components.contracts.launchpad]` → `contract_version` field, if present, or Cargo.toml)
- [ ] `stellar contract invoke --id $MARKETPLACE_ID -- migrate --admin $ADMIN_PUBLIC` runs without error (or returns `AlreadyMigrated` (#37) if already applied — both are acceptable)

### Compatibility cross-check (versions.toml `[compatibility]` table)

The `versions.toml` compatibility entry for this release:

```
release_id = 1
contracts_marketplace = "0.1.0"
contracts_launchpad = "0.1.0"
indexer = "1.0.0"
frontend = "0.1.0"
event_schema = "1"
db_migration = "20260724000000"
contract_version = "1.1.0"
```

- [ ] Indexer reports version `1.0.0` at `/health` or via `GET /api/version`
- [ ] Indexer `db_migration_version` in deployment matches `20260724000000`
- [ ] Frontend build version matches `0.1.0`
- [ ] Event schema version in indexer config matches `1`

### Rollback criteria

If any verification step fails:

1. **Checksum mismatch** → abort; do not upload any WASM. Download release assets again from the GitHub Release page and re-verify.
2. **cosign or attestation failure** → treat artifact as untrusted; file a security incident (see `docs/INCIDENT_RUNBOOK.md`).
3. **`version()` mismatch after upload** → the wrong WASM was deployed; redeploy with the correct artifact, then re-verify.
4. **`migrate()` returns unexpected error** → check `versions.toml contract_version` against the deployed binary's `version()` output; a migration for a version that does not match the binary is a no-op but indicates a process error.

No rollback of a Soroban WASM upload is possible once the upload transaction confirms (WASM is immutable once stored). A contract upgrade can be reversed by re-uploading the previous WASM hash and calling `stellar contract upgrade` again, provided you retained the previous release's artifacts.
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
