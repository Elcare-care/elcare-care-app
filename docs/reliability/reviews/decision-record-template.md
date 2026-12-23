# Reliability review decision record — YYYY-QN

**Date:** YYYY-MM-DD  
**Chair:**  
**Participants:**  
**Quorum met:** Yes / No

---

## Deployed version baseline

Snapshot from [`versions.toml`](../../../versions.toml) at review time:

| Field | Value |
|---|---|
| `release_id` | |
| Marketplace contract | |
| Launchpad contract | |
| `contract_version` (marketplace storage) | |
| Indexer | |
| Indexer API | |
| DB migration | |
| Frontend | |
| Event schema | |

`validate-compatibility.sh` result: Pass / Fail (link to CI run or note fixes)

**Intentional skew (if any):** None / describe with expiry quarter

---

## Inputs reviewed

Confirm each of the 15 input categories from [quarterly-review-process.md §2](../quarterly-review-process.md#2-review-inputs-collect-before-the-session). Use `N/A — <reason>` only when a category genuinely does not apply this quarter.

- [ ] §1 Contract releases and `CONTRACT_VERSION` changes
- [ ] §2 Audit / security scan findings + CVE age
- [ ] §3 Production metrics
- [ ] §4 Incidents and near misses
- [ ] §5 Dependency / compatibility report
- [ ] §6 Release skew vs `versions.toml` + artifact retention audit
- [ ] §7 Support trends
- [ ] §8 Tabletop / exercise outcomes
- [ ] §9 Game day results (or explicit note: no game day held — reason: ___)
- [ ] §10 Open reliability backlog + retired items
- [ ] §11 Secret inventory reconciliation
- [ ] §12 Backup drill evidence
- [ ] §13 Alert health reconciliation
- [ ] §14 Load test results
- [ ] §15 Accessibility and privacy

**Links:**

---

## Backlog scoring updates

| ID | Previous priority | New priority | Notes |
|---|---|---|---|
| | | | |

---

## Retired items

| ID | Summary | Retired | Rationale | GitHub issue closed |
|---|---|---|---|---|
| | | | | |

---

## Dependency audit SLA (REL-006)

- Cargo audit result: Pass / Fail
- npm audit result: Pass / Fail
- Oldest open high/critical advisory age: <N days or N/A>
- Advisories exceeding 30-day SLA: <list or N/A>

---

## Secret inventory reconciliation (REL-005)

- `docs/secret-inventory.md` last updated: YYYY-MM-DD
- CRITICAL secrets within rotation window: Yes / No (list overdue)
- SENSITIVE secrets within rotation window: Yes / No (list overdue)
- Undocumented secrets: Yes / No
- Gitleaks result: Pass / Fail

---

## Backup drill (this quarter)

- Most recent `verify-restore` result: PASS / FAIL (link to CI run)
- Backup age at drill time: <N> hours
- Manual drill recorded: Yes / No

---

## Alert health reconciliation

- `grafana-dashboard-ownership.md` current: Yes / No
- Alerts without an owner: <list or N/A>
- Alerts fired without incident record: <list or N/A>

---

## Game day results

- Game day held: Yes / No
- Scenario / RTO / RPO: <summary or N/A — if No, record reason>
- New backlog IDs: <list or N/A>

---

## Decisions

| ID / topic | Decision | Owner | Target milestone |
|---|---|---|---|
| | Prioritize / Defer / Retire / Accept risk | | |

---

## Follow-up actions

Every row must have a named owner and a due date. This record must not be merged until all rows are complete.

- [ ] Owner — action — due (quarter or release_id)
- [ ] Update [`backlog.md`](../backlog.md) (re-scores, new items, retired items)
- [ ] Close or update GitHub issues with rationale

---

## Sign-off

| Name / role | Date |
|---|---|
| Review chair | |
| Security Lead (if security items decided) | |
