# Container Image Digest Policy

**Owner:** DevOps Engineer · Release Lead (for release-tagged images)  
**Related:** [`k8s/indexer-deployment.yaml`](../../k8s/indexer-deployment.yaml) · [`docs/RELEASE_VERIFICATION.md`](../RELEASE_VERIFICATION.md) · [`.github/workflows/release.yml`](../../.github/workflows/release.yml) · [`scripts/release/verify-artifact.sh`](../../scripts/release/verify-artifact.sh)

---

## Background

A container image tag such as `elcarehub/indexer:latest` is **mutable**: the same tag can point to a different image layer set after a push, without warning. An image digest such as `elcarehub/indexer@sha256:abc123…` is **immutable**: it is a content hash of the manifest, and it uniquely identifies exactly one image.

Using mutable tags in production Kubernetes manifests means a node pull triggered by a pod restart or scale-out may silently pull a different image than the one that was originally tested. Using digests eliminates that class of drift.

---

## Current state

`k8s/indexer-deployment.yaml` currently uses:

```yaml
image: elcarehub/indexer:latest
imagePullPolicy: Always
```

This is a mutable tag with `Always` pull policy. It is acceptable for the **current environment** (Testnet/staging, no container registry configured) because:

1. No container registry is wired up — the image is built locally via `docker save` / `docker load` or via Docker Compose, not pulled from a registry during deployments.
2. `release.yml` captures a local content digest in `image-id.txt` (`docker inspect --format='{{.Id}}'`) and attaches it to the GitHub Release as a release evidence artifact, providing a verifiable identity even without a registry digest.
3. The environment does not yet have a production Kubernetes cluster pulling from a shared registry.

Once a container registry (GHCR, ECR, or similar) is wired up, the policy in [When to switch to digest pinning](#when-to-switch-to-digest-pinning) must be applied before the first production deployment.

---

## When to switch to digest pinning

Switch from mutable tags to pinned digests when **any** of the following become true:

| Condition | Action required |
|---|---|
| A container registry (GHCR, ECR, GCR) is configured and images are pushed from CI | Pin the digest in `k8s/indexer-deployment.yaml` for production namespaces |
| The Kubernetes cluster is used for a production or mainnet deployment | Mutable tags are not acceptable for production |
| The image is pulled by multiple nodes or replicas in a cluster | A race between pulls with mutable tags can cause version skew |
| A security event involving image tampering occurs | Immediately audit all deployed manifests for digest pinning |

---

## How to update image digests

### Step 1 — Build and push the image (CI)

`release.yml` builds the indexer image and captures the local content digest:

```bash
docker build \
  --build-arg BUILD_SHA="${GITHUB_SHA}" \
  --build-arg BUILD_TIME="$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  -t "elcarehub-indexer:${TAG}" \
  indexer

# Capture local content digest (image ID, not a registry digest)
docker inspect --format='{{.Id}}' "elcarehub-indexer:${TAG}" > image-id.txt
```

Once a registry is configured, add a push step and capture the registry digest:

```bash
docker push "ghcr.io/your-org/elcarehub-indexer:${TAG}"

# Capture the registry digest (this is the pinnable value)
DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' "ghcr.io/your-org/elcarehub-indexer:${TAG}" \
  | cut -d@ -f2)
echo "Registry digest: $DIGEST"
```

### Step 2 — Verify the image before pinning

Before writing the digest into a manifest, verify the image against release artifacts:

```bash
# 1. Download release assets
gh release download <tag> --repo your-org/elcarehub --dir ./release-assets

# 2. Run the full artifact verification
./scripts/release/verify-artifact.sh \
  --dir ./release-assets \
  --repo your-org/elcarehub \
  --tag <tag>
# All three steps (SHA256SUMS, cosign, attestation) must PASS

# 3. Confirm the image digest matches the release artifact
# The image-id.txt in release-assets contains the local content digest
# recorded at build time. Compare it to the pushed image:
cat ./release-assets/image-id.txt
docker inspect --format='{{.Id}}' "ghcr.io/your-org/elcarehub-indexer:${TAG}"
# These must match
```

For images with cosign signatures (once a registry is configured):

```bash
# Verify cosign signature on the registry image
cosign verify \
  --certificate-identity-regexp '^https://github.com/your-org/elcarehub/\.github/workflows/release\.yml@refs/tags/.*$' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  "ghcr.io/your-org/elcarehub-indexer:${TAG}@${DIGEST}"
```

### Step 3 — Update the manifest

Replace the mutable tag with the verified digest in `k8s/indexer-deployment.yaml`:

```yaml
# Before (mutable tag — acceptable for current non-registry environments)
image: elcarehub/indexer:latest

# After (immutable digest — required for registry-based production deployments)
image: ghcr.io/your-org/elcarehub-indexer:v1.4.0@sha256:abc123def456...
```

Retain the tag alongside the digest (`:v1.4.0@sha256:…`) so the manifest is human-readable. The digest is what Kubernetes actually uses to pull; the tag is documentation.

### Step 4 — Commit the manifest

Digest changes must be committed to the repository. A manifest with an unpinned or unverified digest must not be applied to a production cluster.

```bash
git add k8s/indexer-deployment.yaml
git commit -m "chore(k8s): pin indexer image to v1.4.0 digest sha256:abc123..."
```

---

## How to verify source and signature

For every image in a production manifest, an operator must be able to answer:

1. **What commit produced this image?** — From `PROVENANCE.json` in the GitHub Release for the image's tag: `source.commit` field.
2. **Was the image built by the expected workflow?** — `cosign verify` or `gh attestation verify` against the registry image, scoped to `release.yml`.
3. **Do the image bytes match what CI produced?** — The `image-id.txt` release asset contains the local content digest; compare it to the pushed digest.

```bash
# From release assets (after gh release download)
jq .source.commit ./release-assets/PROVENANCE.json

# From the registry image (after registry is wired up)
gh attestation verify \
  "ghcr.io/your-org/elcarehub-indexer:v1.4.0@sha256:abc123..." \
  --repo your-org/elcarehub
# Expected: "Attestation verified"

# Content digest cross-check
cat ./release-assets/image-id.txt
# Compare to: docker inspect --format='{{.Id}}' <image>
```

---

## Recovery if an image is unavailable

If the pinned digest is no longer pullable (registry outage, image deleted, registry migration):

| Scenario | Recovery path |
|---|---|
| Registry temporarily unreachable | Use `imagePullPolicy: IfNotPresent` temporarily so nodes reuse a locally cached copy; restore `Always` once the registry recovers |
| Image deleted from registry | Re-push the image from the `elcarehub-indexer-<tag>.tar` tarball in the GitHub Release: `docker load -i elcarehub-indexer-<tag>.tar && docker push ghcr.io/your-org/elcarehub-indexer:<tag>` |
| Digest mismatch after re-push | The re-pushed image will have a different digest if the build was not fully reproducible; re-run `verify-artifact.sh` against the re-pushed image and update the manifest with the new digest |
| Registry migration (e.g. GHCR → ECR) | Pull the image from the old registry, re-tag for the new registry, push, verify with `cosign`/`gh attestation verify`, update the manifest |

**Never** apply a manifest with a digest you cannot verify against a signed release artifact. If verification fails, treat it as a potential supply-chain incident and follow [INCIDENT_RUNBOOK.md](../INCIDENT_RUNBOOK.md).

---

## Why mutable tags are acceptable in the current environment

The following conditions together make `latest` with `imagePullPolicy: Always` an acceptable interim choice:

1. **No shared registry:** Images are not pulled from a remote registry during Kubernetes deployments today. The image is loaded locally via `docker load` or built in-place. `imagePullPolicy: Always` with no registry configured causes a pull failure, so nodes effectively use whatever image was loaded — not an arbitrary latest tag from the internet.
2. **Testnet only:** The current cluster targets Stellar Testnet. The blast radius of a compromised image is limited to test funds.
3. **Release evidence chain:** `release.yml` records `image-id.txt` (local content digest) and signs it via `actions/attest-build-provenance`. An operator can verify the identity of the image that was used in a release even without a registry digest.
4. **Documented gap:** `docs/RELEASE_VERIFICATION.md` explicitly records this as `Unavailable — no container registry configured` in the release evidence index and states the remediation path.

When these conditions change — specifically when a registry is wired up or when the first mainnet deployment occurs — the interim justification is no longer valid and digest pinning becomes mandatory.

---

## Manifest annotation standard

When a mutable tag is intentionally retained (e.g. for a non-production environment), annotate the manifest:

```yaml
containers:
- name: indexer
  # Mutable tag: acceptable for testnet/staging (no registry configured).
  # Switch to digest pinning before any mainnet/production deployment.
  # See docs/guides/image-digest-policy.md — "When to switch to digest pinning".
  image: elcarehub/indexer:latest
  imagePullPolicy: Always
```

When a digest is pinned, include the tag for readability and a comment referencing the release:

```yaml
containers:
- name: indexer
  # Digest pinned to release v1.4.0.
  # Verified via scripts/release/verify-artifact.sh.
  # See docs/guides/image-digest-policy.md — "How to update image digests".
  image: ghcr.io/your-org/elcarehub-indexer:v1.4.0@sha256:abc123def456...
  imagePullPolicy: IfNotPresent
```

---

## Related

- [`docs/RELEASE_VERIFICATION.md`](../RELEASE_VERIFICATION.md) — full artifact verification procedure including `image-id.txt`
- [`k8s/indexer-deployment.yaml`](../../k8s/indexer-deployment.yaml) — live Kubernetes manifest
- [`.github/workflows/release.yml`](../../.github/workflows/release.yml) — image build and signing
- [`scripts/release/verify-artifact.sh`](../../scripts/release/verify-artifact.sh) — artifact verification script
- [`docs/guides/docker-hardening.md`](./docker-hardening.md) — container security rules
