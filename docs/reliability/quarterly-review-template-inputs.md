# Quarterly Review Input Collection Template

Use this template to gather artifacts **before** the quarterly reliability review session. The review chair should collect these inputs and link them in the decision record.

---

## Review Information

**Quarter:** YYYY-QN  
**Target Review Date:** YYYY-MM-DD  
**Review Chair:**  
**Expected Participants:**

---

## 1. Contract Releases and `CONTRACT_VERSION` Changes

**Owner:** On-chain safety (Backend Lead - contracts)

**Artifacts to collect:**
- [ ] Git tags for contract releases since last review
- [ ] Deploy logs or deployment runbook outcomes
- [ ] `versions.toml` snapshot showing current production state
- [ ] Any contract upgrade incidents or rollbacks

**Summary:**
```
Release ID: 
Contract Version (marketplace): 
Contract Version (launchpad): 
Deployment Date: 
Notable Changes: 
```

**Links:**
- 

---

## 2. Audit / Security Scan Findings

**Owner:** Security Lead

**Artifacts to collect:**
- [ ] Cargo audit output (`cargo audit`)
- [ ] npm audit output (`npm audit`)
- [ ] Gitleaks scan results
- [ ] External audit reports (if any)
- [ ] Triaged findings from `SECURITY_SCANNING_TRIAGE.md` (if exists)
- [ ] Age of any open high/critical CVE advisory exceptions in `docs/advisory-exceptions.md` — record the oldest finding date and confirm it has not exceeded the REL-006 SLA

**Summary:**
```
High/Critical CVEs: 
Dependency Updates Required: 
Security Findings: 
Oldest open high/critical CVE age (days): 
```

**Links:**
- 

---

## 3. Production Metrics and SLO Signals

**Owner:** Availability (DevOps Engineer)

**Artifacts to collect:**
- [ ] Prometheus dashboard snapshot (indexer lag, error rates)
- [ ] Health endpoint status (last 90 days)
- [ ] Uptime percentage
- [ ] RPC failover incidents
- [ ] Cache invalidation metrics (if instrumented)

**Summary:**
```
Indexer Lag (p95): 
Error Rate (p99): 
Uptime: 
Notable Outages: 
```

**Links:**
- 

---

## 4. Incidents and Near Misses

**Owner:** Review Chair

**Artifacts to collect:**
- [ ] All completed incident write-ups in `docs/incidents/` since last review
- [ ] Near-miss events (see quarterly review process definition)
- [ ] Post-incident action items and their completion status
- [ ] Tabletop exercise outcomes (see `docs/runbooks/tabletop-exercises.md`)

**Summary:**
```
Incidents This Quarter: 
Near Misses: 
Unresolved Action Items: 
```

**Links:**
- 

---

## 5. Dependency and Compatibility Reports

**Owner:** Data Correctness (Backend Lead - indexer)

**Artifacts to collect:**
- [ ] `scripts/validate-compatibility.sh` output (CI run or local)
- [ ] Dependabot alerts summary
- [ ] Event schema version drift analysis
- [ ] Database migration compatibility (if migrations ran)

**Summary:**
```
Compatibility Validation: Pass / Fail
Version Mismatches: 
Pending Dependabot PRs: 
```

**Links:**
- 

---

## 6. Release Skew vs `versions.toml`

**Owner:** Availability (DevOps Engineer)

Compare every deployed component against the pinned versions in `versions.toml`. Intentional skew must have a written justification and an expiry quarter.

**Artifacts to collect:**
- [ ] `versions.toml` snapshot at review time (copy the `[release]` and `[components.*]` blocks)
- [ ] Deployed versions from production health endpoints or deploy logs
- [ ] Output of `bash scripts/validate-compatibility.sh`
- [ ] Any intentional skew documented in the previous decision record — confirm it has not exceeded its expiry quarter
- [ ] Artifact retention audit: confirm all `upload-artifact` steps in every workflow match the retention classes in `docs/reliability/ci-artifact-retention-policy.md` (required quarterly per that policy)

**Summary:**
```
release_id deployed:         (versions.toml pin: )
Marketplace contract:        (pin: )
Launchpad contract:          (pin: )
Indexer:                     (pin: )
Indexer API:                 (pin: )
DB migration:                (pin: )
Frontend:                    (pin: )
Event schema:                (pin: )
validate-compatibility.sh:   Pass / Fail
Components with skew: 
Intentional skew (expires):  
Artifact retention audit:    Pass / Fail (note any out-of-policy steps)
```

**Links:**
- 

---

## 7. Support Trends

**Owner:** Support (Frontend Lead or designated liaison)

**Artifacts to collect:**
- [ ] GitHub issues labeled `support` (last 90 days)
- [ ] Internal support ticket summary (if using external system)
- [ ] Common user-reported errors (contract error codes, wallet issues)
- [ ] Transaction UX friction points

**Summary:**
```
Total Support Requests: 
Top 3 Issues: 
1. 
2. 
3. 

User-Facing Gaps: 
```

**Links:**
- 

---

## 8. Tabletop / Exercise Outcomes

**Owner:** Security Lead

**Artifacts to collect:**
- [ ] Completed tabletop exercises from `docs/runbooks/tabletop-exercises.md`
- [ ] Findings and action items from each exercise
- [ ] Runbook gaps identified during exercises

**Summary:**
```
Exercises Completed This Quarter: 
High-Priority Findings: 
Runbook Updates Needed: 
```

**Links:**
- 

---

## 9. Game Day Results

**Owner:** Availability (DevOps Engineer)

A game day is a live failure-injection drill (distinct from a tabletop read-through). Record RTO/RPO outcomes and any new backlog items generated. See `docs/reliability/backlog.md §Game Day Findings Template` for the row format.

**Artifacts to collect:**
- [ ] Game day scenario name and date — or explicit note that no game day ran this quarter
- [ ] RTO achieved vs. target
- [ ] RPO achieved vs. target
- [ ] Data integrity result
- [ ] New backlog rows added as a result (IDs)
- [ ] Runbook gaps or automation opportunities identified

**Summary:**
```
Game day held this quarter: Yes / No
Scenario: 
RTO target / achieved: 
RPO target / achieved: 
Data integrity: 
New backlog IDs: 
```

**Links:**
- 

---

## 10. Open Reliability Backlog

**Owner:** Review Chair

**Artifacts to collect:**
- [ ] Current state of `docs/reliability/backlog.md`
- [ ] Open GitHub issues tagged `reliability`
- [ ] Stale backlog items (>6 months old, no updates)
- [ ] Items with status `Retired` added since the last review — confirm each has a retirement rationale and a closed GitHub issue

**Summary:**
```
Total Open Items: 
High-Priority Items (score >10): 
Stale Items Requiring Re-score: 
Items Retired This Quarter: 
```

**Links:**
- 

---

## 11. Secret Inventory Reconciliation

**Owner:** Security Lead

Compare secrets in active use against the inventory in `docs/secret-inventory.md`. Confirm that every CRITICAL and SENSITIVE secret is within its rotation window and that no undocumented secret is in production use.

**Artifacts to collect:**
- [ ] `docs/secret-inventory.md` — current version; confirm Last Updated date is within the last quarter
- [ ] Rotation log for CRITICAL secrets (90-day window): `ADMIN_SECRET`, `KEEPER_SECRET`
- [ ] Rotation log for SENSITIVE secrets (180-day window): `DATABASE_URL`, `PINATA_JWT`, `HEALTH_DETAILS_TOKEN`
- [ ] Gitleaks scan output from CI — confirm no new committed secrets since last review
- [ ] List of any secrets added, removed, or reclassified since the last review
- [ ] Confirm every GitHub Actions secret referenced in workflow files has a corresponding row in `docs/secret-inventory.md`

**Summary:**
```
Inventory last updated:                  
CRITICAL secrets within rotation window: Yes / No (list any overdue)
SENSITIVE secrets within rotation window: Yes / No (list any overdue)
Undocumented secrets found:              Yes / No (list)
Secrets added this quarter:              
Secrets removed this quarter:            
Gitleaks result:                         Pass / Fail
```

**Links:**
- 

---

## 12. Backup Drill Evidence

**Owner:** Availability (DevOps Engineer)

Confirm that the daily `db-backup` CI workflow has run successfully this quarter and that at least one full manual restore drill has been completed and recorded.

**Artifacts to collect:**
- [ ] Link to the most recent green `db-backup` → `Restore Verification (DR Drill)` CI run
- [ ] Completed `docs/reliability/backup-retention-verification-report.md` for this quarter (all five evidence rows must show PASS)
- [ ] Manual drill log if any scheduled run failed during the quarter — confirm the failure was investigated and an incident or backlog item was opened
- [ ] Confirm backup age at the time of the drill was under the 25-hour threshold defined in `scripts/backup/restore.sh`

**Summary:**
```
db-backup CI: all runs green this quarter? Yes / No (note any failures)
Most recent verify-restore result:         PASS / FAIL
Backup age at drill time:                  hours (threshold: < 25)
Manual drill completed and recorded:       Yes / No
Incidents opened for backup failures:      
```

**Links:**
- 

---

## 13. Alert Health Reconciliation

**Owner:** Availability (DevOps Engineer)

Verify that every Grafana dashboard and alert rule in `docs/reliability/grafana-dashboard-ownership.md` has a named owner and a linked runbook, and that every alert that fired this quarter has a corresponding incident or near-miss record.

**Artifacts to collect:**
- [ ] `docs/reliability/grafana-dashboard-ownership.md` — confirm all rows are current and no dashboard or alert is listed without an owner
- [ ] Alert rule reconciliation table in that doc — confirm all entries show `Reconciled`; note any `Mismatch` rows
- [ ] List of alerts that fired during the quarter (from Grafana / PagerDuty history)
- [ ] For each fired alert: confirm an incident or near-miss record exists in `docs/incidents/`
- [ ] Confirm any new alert rules added this quarter are reflected in `grafana-dashboard-ownership.md`

**Summary:**
```
Dashboard/alert inventory current: Yes / No (note gaps)
Alert reconciliation status:       all Reconciled? Yes / No
Alerts fired this quarter:         
Alerts without incident record:    
New alerts added this quarter:     
```

**Links:**
- 

---

## 14. Load Test Results (if available)

**Owner:** Availability (DevOps Engineer)

**Artifacts to collect:**
- [ ] `LOAD_TEST_RESULTS.md` (if exists)
- [ ] Performance regression analysis
- [ ] Stress test outcomes (peak load, failure thresholds)

**Summary:**
```
Last Load Test Date: 
Peak Throughput: 
Bottlenecks Identified: 
```

**Links:**
- 

---

## 15. Accessibility and Privacy

**Owner (Accessibility):** Frontend Lead  
**Owner (Privacy):** Security Lead + Legal (as needed)

**Artifacts to collect:**
- [ ] jest-axe CI failures or regressions
- [ ] Playwright a11y test results (`tests/e2e/a11y.spec.ts`, `tests/e2e/a11y-keyboard.spec.ts`)
- [ ] Open or newly filed accessibility regression issues (label `a11y`) — confirm each has a severity and an owner
- [ ] WCAG gap analysis (if available)
- [ ] PII audit findings (logs, retention, moderation data)
- [ ] Privacy policy updates or compliance changes

**Summary:**
```
A11y Regressions: 
Open A11y issues (Blocker / Major / Minor): 
WCAG Compliance Status: 
PII Findings: 
```

**Links:**
- 

---

## Pre-Review Checklist

Before the review session, confirm:

- [ ] All domain owners have submitted their inputs (sections 1–15)
- [ ] Version baseline captured (`versions.toml` snapshot — section 6)
- [ ] `validate-compatibility.sh` has run this quarter
- [ ] Secret inventory reconciliation complete and no overdue rotations (section 11)
- [ ] Backup drill evidence collected; `verify-restore` result is PASS (section 12)
- [ ] Alert health reconciliation complete; no unowned alerts (section 13)
- [ ] All artifacts are linked in this document
- [ ] Review chair has prepared agenda with focus topics
- [ ] Decision record template is ready to populate

---

## Change Log

| Date | Change |
|---|---|
| 2026-08-26 | Initial input collection template (Issue #346) |
| 2026-12-17 | Added release skew collection (§6), game day results (§9), secret inventory reconciliation (§11), backup drill evidence (§12), alert health reconciliation (§13); renumbered sections; added dependency audit CVE age to §2; added retired-items step to §10; expanded accessibility inputs in §15; updated pre-review checklist |
