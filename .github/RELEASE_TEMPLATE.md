## Release Checklist

Copy this template for each release. Fill in all sections before tagging.

### Version Declarations

- [ ] Update `versions.toml`:
  - [ ] Bump `release_id`
  - [ ] Update `[components.contracts.marketplace]` version
  - [ ] Update `[components.contracts.launchpad]` version
  - [ ] Update `[components.indexer]` version and `db_migration_version`
  - [ ] Update `[components.frontend]` version
  - [ ] Update `[components.event_schema]` version (if event fields changed)
  - [ ] Add new entry to `[compatibility].valid_combinations`
- [ ] Update `indexer/package.json` → `version`
- [ ] Update `frontend/elcarehub-app/package.json` → `version`
- [ ] Update `contracts/soroban-marketplace/Cargo.toml` → `version` (if changed)
- [ ] Update `contracts/launchpad/Cargo.toml` → `version` (if changed)
- [ ] Update `indexer/openapi.json` → `info.version` (if API changed)

### Compatibility Validation

- [ ] Run `bash scripts/validate-compatibility.sh` — all checks pass
- [ ] All CI jobs pass: contracts, frontend, indexer, e2e, integration
- [ ] Event catalog check passes (`npx vitest src/__tests__/event-catalog.test.ts --run`)
- [ ] OpenAPI spec is in sync (`npm run check-openapi` in indexer)
- [ ] Database migration applies cleanly on fresh DB
- [ ] Database migration applies cleanly on upgrade from previous version
- [ ] Frontend production build succeeds (`npm run build`)
- [ ] Contract WASM builds and passes all tests (`cargo test`)

### Documentation

- [ ] Update `CHANGELOG.md` with this release entry
- [ ] Update `COMPATIBILITY.md` matrix (add new row, update versions)
- [ ] Document required migrations in CHANGELOG.md
- [ ] Document rollback procedure in CHANGELOG.md
- [ ] Note any breaking changes for API consumers or event parsers
- [ ] Update `docs/guides/deployment.md` if deployment process changed
- [ ] If contract files were changed: threat-model record exists in `docs/threat-models/` and independent reviewer has signed off

### Deployment

- [ ] Tag release: `git tag -a v<release_id> -m "Release <release_id> — <summary>"`
- [ ] Build Docker image: `docker build -t elcarehub-indexer:v<version> indexer/`
- [ ] Push Docker image to registry
- [ ] Deploy contracts (if changed): `bash scripts/deploy/deploy_contract.sh`
- [ ] Deploy indexer: `kubectl rollout restart deployment/indexer`
- [ ] Frontend deploys via Vercel (automatic on merge to main)
- [ ] Verify `/health/details` returns correct component versions
- [ ] Verify frontend footer shows correct version
- [ ] Verify API response headers include version metadata

### Rollback Readiness Record

Fill this in before tagging. It is the source for the rollback fields of the
[Release Evidence Index](../docs/RELEASE_VERIFICATION.md#release-evidence-index) and for the
rollback record in any incident that triggers a rollback decision
(see [`DEPLOYMENT.md`](../DEPLOYMENT.md) "Release Rollback Decision Template").

- [ ] **Previous release** (tag + `release_id` that will be restored): `__`
- [ ] **Failing release** (tag + `release_id` being rolled back): `__`
- [ ] **Affected components**: contracts / indexer / frontend / event schema / DB migration — list all that changed in the failing release
- [ ] **Previous release artifacts retained** (WASM files, ABI dist, frontend tarball, indexer image tar + `image-id.txt`) — verify with `./scripts/release/verify-artifact.sh --dir <previous-release-assets> --tag <previous-tag>`
- [ ] **On-chain state reversibility**: state whether on-chain state can be undone — WASM uploads are immutable once confirmed; a contract upgrade is reversible only by re-uploading the previous WASM hash and calling `stellar contract upgrade` again; contract storage changes are **not** undone by an upgrade rollback
- [ ] **Data-migration constraints**: `db_migration_version` of previous vs. failing release; whether the migration is expand-contract reversible, or requires a restore from backup (`scripts/backup/backup.sh`) — record the restore point used
- [ ] **Contract / indexer compatibility**: previous release's `[compatibility]` entry (`min_indexer`, `event_schema`, `min_frontend`) still satisfies the rolled-back component set; indexer decoder ordering rule (indexer before contract) is respected on re-promotion
- [ ] **Mixed-version prevention**: sequence that restores frontend and indexer together (or pins frontend to the indexer API version it was built against) so no window exists where the frontend calls a newer/older indexer API or parses an event schema the rolled-back indexer does not emit; note the `kubectl rollout undo` + frontend redeploy order
- [ ] **Support message**: pre-drafted, non-secret user-facing message (what broke, what users must do, status-page link) — see [`docs/runbooks/contract-pause-communication-template.md`](../docs/runbooks/contract-pause-communication-template.md) for the field set
- [ ] **Rollback decision owner + escalation path**: taken from the decision table in `DEPLOYMENT.md`

### Post-Deploy Verification

- [ ] Smoke test: create listing, buy artwork, verify events parsed correctly
- [ ] Check Grafana dashboard for anomalies
- [ ] Verify Sentry error rate is baseline
- [ ] Confirm no new unknown event types in indexer logs
