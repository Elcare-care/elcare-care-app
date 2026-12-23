# Quarterly Reliability Review Issue Template

This document provides a copyable GitHub issue body pattern for the quarterly reliability review. It consolidates evidence from incidents, open backlog items, and release skew so each review produces a consistent, auditable record.

**Related documents:**
- [Quarterly Review Process](./quarterly-review-process.md)
- [Reliability Backlog](./backlog.md)
- [Reliability README](./README.md)

## How to Use

1. Open a new GitHub issue in this repository.
2. Title it: `Quarterly Reliability Review — YYYY-QN` (for example, `Quarterly Reliability Review — 2025-Q1`).
3. Copy the issue body pattern below into the issue description.
4. Fill in every section. Use `N/A` only with a short justification.
5. Link the completed issue from the reliability README review log (if present) and attach it to the review meeting notes.

## Copyable Issue Body Pattern

```markdown
## Quarterly Reliability Review — YYYY-QN

**Owner:** @<review-owner>
**Trigger:** Scheduled quarterly review (first week after quarter close)
**Expected output:** Completed review record, prioritized action items with owners and due dates, and escalation notes
**Rollback / escalation:** If the review cannot be completed on schedule, escalate to @<reliability-lead> and record the reason in this issue.

### 1. Review Period

- **Quarter:** YYYY-QN
- **Start date:** YYYY-MM-DD
- **End date:** YYYY-MM-DD
- **Review meeting date:** YYYY-MM-DD

### 2. Attendees / Owners

| Role | Name / Handle | Responsibility |
| --- | --- | --- |
| Review owner | @ | Drives the review, files this issue |
| Reliability lead | @ | Approves action items and escalations |
| On-call representative | @ | Incident summary input |
| Service owner(s) | @ | Backlog and release skew input |

### 3. Incident Summary

Summarize incidents from the review period. Reference incident issues or postmortems.

| Incident | Date | Severity | Impact | Root cause | Postmortem link | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |

- **Total incidents:** N
- **Sev1 / Sev2 count:** N / N
- **Recurring themes:** <list>
- **Open postmortem action items carried forward:**

| Action item | From incident | Original owner | Current owner | Original due date | New due date | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |

> Every carried-forward action item must have a current owner and a new due date. Leave no row with either field blank.

### 4. Open Backlog Items with Scores

List open items from [backlog.md](./backlog.md) using the scoring legend defined there (impact, likelihood, effort, dependency, and resulting priority score). Include the score and priority tier for each item.

| ID | Domain | Summary | I | L | E | D | Score | Priority | Owner | Target | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |  |  |  |  |

- **Scoring legend reference:** See [backlog.md](./backlog.md) for impact/likelihood/effort/dependency definitions and score thresholds.
- **Items re-scored this quarter:** <list or N/A>

### 5. Retired Backlog Items

List every item moved to `Retired` status this quarter. Each row must include a retirement rationale and confirm the linked GitHub issue was closed.

| ID | Summary | Retired date | Rationale | GitHub issue closed |
| --- | --- | --- | --- | --- |
|  |  |  |  |  |

> An item cannot be retired without a rationale. Acceptable rationales: fixed in `release_id` N, threat removed, duplicate, or explicit risk acceptance approved in the decision record. Do not leave the rationale column blank.

### 6. Release Skew vs versions.toml

Compare deployed versions against the pinned versions in `versions.toml`. Record any skew and its risk.

| Component | Pinned version (versions.toml) | Deployed version | Skew | Risk | Remediation owner |
| --- | --- | --- | --- | --- | --- |
| release_id | | | | | |
| Marketplace contract | | | | | |
| Launchpad contract | | | | | |
| contract_version | | | | | |
| Indexer | | | | | |
| Indexer API | | | | | |
| DB migration | | | | | |
| Frontend | | | | | |
| Event schema | | | | | |

- **`validate-compatibility.sh` result:** Pass / Fail (link to CI run)
- **Components in compliance:** N / N
- **Accepted skew (with justification and expiry quarter):** <list or N/A>
- **Artifact retention audit:** Pass / Fail — confirm all `upload-artifact` steps match classes in [ci-artifact-retention-policy.md](./ci-artifact-retention-policy.md)

### 7. Dependency Audit SLA Compliance (REL-006)

Track open high and critical CVE advisory exceptions against the SLA. Any finding older than 30 days without a remediation owner and due date is a process failure.

| Advisory / CVE | Ecosystem | Severity | First detected | Age (days) | Owner | Due date | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |

- **Cargo audit result:** Pass / Fail
- **npm audit result:** Pass / Fail
- **Oldest open high/critical finding age:** <N days or N/A>
- **Findings exceeding 30-day SLA:** <list or N/A>

> Every open high/critical advisory must have an owner and a due date. A row with either field blank is an open process failure.

### 8. Secret Inventory Reconciliation (REL-005)

| Field | Value |
| --- | --- |
| `docs/secret-inventory.md` last updated | YYYY-MM-DD |
| CRITICAL secrets within 90-day rotation window | Yes / No (list overdue) |
| SENSITIVE secrets within 180-day rotation window | Yes / No (list overdue) |
| Undocumented secrets found in workflow files | Yes / No (list) |
| Secrets added this quarter | <list or N/A> |
| Secrets removed this quarter | <list or N/A> |
| Gitleaks CI result | Pass / Fail |

> An overdue CRITICAL rotation is a Sev-2 finding. An overdue SENSITIVE rotation is a High backlog item. Neither may be left without an owner and a due date.

### 9. Backup Drill Evidence

| Field | Value |
| --- | --- |
| db-backup CI: all runs green this quarter | Yes / No (link to any failures) |
| Most recent `verify-restore` result | PASS / FAIL (link to CI run) |
| Backup age at drill time | <N> hours (threshold: < 25) |
| Manual drill completed and recorded in [backup-retention-verification-report.md](./backup-retention-verification-report.md) | Yes / No |
| Incidents opened for backup failures | <list or N/A> |

> A FAIL result or an unrecorded drill must produce a backlog item or incident before this review is closed.

### 10. Alert Health Reconciliation

| Field | Value |
| --- | --- |
| [grafana-dashboard-ownership.md](./grafana-dashboard-ownership.md) reviewed and current | Yes / No |
| Alerts without an owner | <list or N/A> |
| Alert reconciliation mismatches | <list or N/A> |
| Alerts fired this quarter | <N> |
| Alerts fired with no incident or near-miss record | <list or N/A> |
| New alert rules added this quarter and reflected in ownership doc | Yes / N/A |

> An alert without an owner, or an alert that fired with no incident record, must produce an action item before this review is closed.

### 11. Game Day Results

| Field | Value |
| --- | --- |
| Game day held this quarter | Yes / No |
| Scenario name | |
| RTO target / achieved | |
| RPO target / achieved | |
| Data integrity | Pass / Fail |
| New backlog IDs from findings | <list or N/A> |
| Runbook gaps identified | <list or N/A> |

> If no game day was held, record the reason and note whether one is planned next quarter. This is a known gap, not a silent omission.

### 12. Tabletop / Exercise Outcomes

| Field | Value |
| --- | --- |
| Exercises completed this quarter | <list or N/A> |
| High-priority findings | <list or N/A> |
| Runbook updates required | <list or N/A> |

**Links:** [tabletop-exercises.md](../runbooks/tabletop-exercises.md)

### 13. Accessibility and Support Trends

**A11y:**

- jest-axe CI failures or regressions this quarter: <list or N/A>
- Playwright a11y test failures (`a11y.spec.ts`, `a11y-keyboard.spec.ts`): <list or N/A>
- Open a11y issues by severity (Blocker / Major / Minor): <counts>
- WCAG gap status: <summary>

**Support:**

- Total support requests (last 90 days): N
- Top 3 issues: 1. / 2. / 3.
- User-facing gaps requiring backlog items: <list or N/A>

### 14. Action Items

Every action item must have an owner and a due date. The review owner must not close this issue until every row in this table has both fields populated.

| # | Action item | Owner | Due date | Linked issue | Status |
| --- | --- | --- | --- | --- | --- |
| 1 |  | @ | YYYY-MM-DD | # | Open |

> **Validation gate:** Before closing this issue, confirm that no row in this table has a blank Owner or a blank Due date. An item with either field missing is incomplete and blocks closure.

### 15. Rollback / Escalation Notes

- **Rollback considerations for this quarter's changes:** <summary or N/A>
- **Escalation path:** @<review-owner> → @<reliability-lead> → @<engineering-manager>
- **Unresolved risks carried to next quarter:** <list each with owner — no anonymous risks>
- **Next review date:** YYYY-MM-DD

### Evidence Result

- **Validation performed:** <e.g., markdown lint, link check, `validate-compatibility.sh` result, `backup-retention-verification-report.md` overall result>
- **Result:** <pass/fail and summary>
- **Recorded by:** @<name> on YYYY-MM-DD
```

## Notes

- Keep this template in sync with [quarterly-review-process.md](./quarterly-review-process.md), [quarterly-review-template-inputs.md](./quarterly-review-template-inputs.md), and the scoring legend in [backlog.md](./backlog.md). If any of these change, update this template in the same pull request.
- Do not include secrets, live credentials, or customer-identifying data in the issue body.
- The review owner is responsible for closing the issue only after every action item in section 14 has an owner and a due date, every carried-forward postmortem action in section 3 has a current owner and a new due date, and every retired backlog item in section 5 has a rationale.
- Use `N/A` only with a short justification. A blank field in sections 7, 8, 9, or 10 is never acceptable — record the result even when it is a clean pass.

---

## Change Log

| Date | Change |
|---|---|
| 2026-08-26 | Initial template (Issue #346) |
| 2026-12-17 | Added retired backlog table (§5), carried-forward postmortem action table (§3), dependency audit SLA section (§7), secret inventory section (§8), backup drill section (§9), alert health section (§10), game day section (§11); expanded backlog scoring columns to include effort and dependency; added validation gate note to action items table |