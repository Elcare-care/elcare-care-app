# Accessibility Statement & Conformance Program

ElcareHub aims to make marketplace workflows usable by people who rely on keyboards, screen readers, and other assistive technologies.

**Last updated:** 2026-12-17  
**Contact:** accessibility@elcarehub.io (placeholder — route via support channel)

---

## Target standard

| Goal | Standard |
|------|----------|
| **Target** | [WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/) |
| **Legal reference** | Align with applicable regional requirements as product scope expands |
| **Scope** | Public marketplace flows: wallet connect, browse/filter, listing detail, checkout, offers, auctions, admin tables |

Full AAA is not claimed. Known exceptions are listed below and tracked in the [reliability backlog](../reliability/backlog.md).

---

## Supported environments

| Category | Supported |
|----------|-----------|
| **Browsers** | Latest two major versions of Chrome, Firefox, Safari, Edge |
| **Screen readers** | NVDA + Firefox (Windows), VoiceOver + Safari (macOS/iOS) |
| **Input** | Keyboard-only, pointer, touch |
| **Viewport** | 320 px minimum width; tested at mobile/tablet/desktop breakpoints |

Wallet extensions (Freighter, Magic.link) follow their own accessibility profiles; we test integration points only.

---

## Audit frequency & severity

| Activity | Cadence | Tooling |
|----------|---------|---------|
| Automated unit a11y | Every PR (component scope) | `jest-axe` — `npm run test:a11y` |
| E2E a11y scan | Weekly CI + release gate | Playwright + `@axe-core/playwright` — `tests/e2e/a11y.spec.ts` |
| Keyboard walkthrough | Quarterly | Manual — `tests/e2e/a11y-keyboard.spec.ts` |
| Full manual audit | Annual (or after major UI redesign) | External or internal WCAG review |

Severity definitions and triage routing are in [Severity definitions](#severity-definitions) below.

---

## Critical workflow coverage

| Workflow | Keyboard | Focus | Contrast | Motion | Screen reader |
|----------|----------|-------|----------|--------|---------------|
| Connect wallet | Tab order, Escape closes modal | Trapped in modal (`useModalA11y`) | Button labels ≥ 4.5:1 | Reduced-motion respected | `aria-modal`, labelled buttons |
| Marketplace filters | All filters operable | Visible focus ring | Filter chips readable | No essential info in motion-only | Filter state in labels |
| Listing / checkout | Checkout steps reachable | Focus returns on close | Price/error text contrast | Loading via `StatusAnnouncer` | Live region for tx state |
| Auctions / offers | Bid/offer forms | Same as checkout | Countdown readable | Countdown static when reduced-motion | Status announcements |
| Admin tables | Row actions via keyboard | Skip links where present | Table headers associated | — | Sort/filter announced |
| SSE-driven updates | N/A | Focus not stolen on update | Stale banner contrast | Reorg banner non-flashing | `StatusAnnouncer` for critical changes |

Implementation references:

- `frontend/elcarehub-app/src/components/a11y/StatusAnnouncer.tsx`
- `frontend/elcarehub-app/src/hooks/useModalA11y.ts`
- `frontend/elcarehub-app/src/hooks/useReducedMotion.ts`
- Tests: `frontend/elcarehub-app/src/__tests__/a11y/`, `tests/e2e/a11y*.spec.ts`

---

## Reduced motion

Nonessential animations (transitions, pulsing loaders, decorative gradients) honor `prefers-reduced-motion: reduce`:

- Global CSS: `globals.css` → `@media (prefers-reduced-motion: reduce)`
- Runtime hook: `useReducedMotion()` for component-level animation toggles
- E2E: `viewport-responsive.spec.ts` — auction countdown readable under reduced motion

Essential feedback (error states, focus indicators) remains visible without animation.

---

## Known exceptions

| Area | Issue | Severity | Tracking |
|------|-------|----------|----------|
| Wallet extension UI | Controlled by third party | Exception | Document workaround in wallet-incompatibility runbook |
| Complex data tables (admin) | Some sort icons lack long description | Minor | REL backlog |
| CI a11y gate on every PR | Deferred full gate to 2027-Q1 | Process | [2026-Q3 review](../reliability/reviews/2026-Q3.md) |

---

## Audit verification checklist

- **Route change announcements (#1228):** `RouteChangeAnnouncer` announces client-side App Router navigations once per route change using `#main-content h1`, falling back to `document.title` and `pathname`, and suppresses duplicate announcements for in-page updates.
- **Color contrast (#1227):** Run `npm run test:a11y` and `tests/e2e/a11y.spec.ts` to verify no serious or critical contrast violations; status indicators must include textual labels rather than relying on color alone.
- **Modal focus restoration (#1224):** Modals use `useModalA11y` to trap focus while open, close on `Escape` where non-destructive, and restore focus to the opener element on cancel, confirm, or overlay dismissal.
- **Form label associations (#1223):** Wallet, listing, offer, launchpad, moderation, and support forms must associate every control with a visible `<label>` or explicit accessible name, including prefix/suffix and currency inputs.

---

## Integration with tests

```bash
# Unit a11y (jest-axe)
cd frontend/elcarehub-app && npm run test:a11y

# E2E a11y
cd frontend/elcarehub-app && npm run test:e2e -- tests/e2e/a11y.spec.ts tests/e2e/a11y-keyboard.spec.ts
```

Visual regression and E2E flows should include at least one keyboard-only path for release candidates.

---

## Reporting issues

Users can report accessibility barriers via the in-app support link or GitHub Issues tagged `a11y`. Use the **[Accessibility Regression template](../../.github/ISSUE_TEMPLATE/accessibility_regression.md)** so the report includes everything needed for triage. We acknowledge reports within 5 business days and provide severity classification within 10 business days.

---

## Regression issue template

The template at `.github/ISSUE_TEMPLATE/accessibility_regression.md` captures:

| Field | Purpose |
|-------|---------|
| **Route / pathname** | Tells the engineer exactly which page to load (`/explore`, `/listings/42`) |
| **Component / test ID** | Maps directly to `data-testid` attributes used in `a11y.spec.ts` and `a11y-keyboard.spec.ts` |
| **Viewport** | Distinguishes breakpoint-specific regressions (320 px mobile vs. 1280 px desktop) |
| **Assistive technology** | Identifies NVDA + Firefox (Windows) vs. VoiceOver + Safari (macOS/iOS) failures — both are supported targets |
| **Axe rule ID + impact** | Links the automated finding to its WCAG criterion and routes it to the right test file |
| **Keyboard sequence** | Lists exact key presses so any engineer can reproduce without AT installed |
| **Screenshot / recording** | Shows focus indicator state or missing announcement; redact personal data |
| **Impact assessment** | Names which user group is blocked and which workflow is affected |
| **Workaround** | Required field — a Blocker must state "No workaround exists" explicitly |
| **Reproduction commands** | Pre-filled `npm run test:a11y` and E2E commands so CI output can be attached immediately |

A report without **route**, **keyboard sequence** (or axe rule ID), **impact**, and **workaround** is incomplete for triage.

---

## Severity definitions

| Level | Definition | SLA |
|-------|------------|-----|
| **Blocker** | Core task impossible without mouse/sight | Fix before release |
| **Major** | Task completable with undue burden | Fix within 30 days |
| **Minor** | Cosmetic or edge-case announcement gap | Backlog |
| **Exception** | Documented third-party or platform limitation | Review quarterly |

The severity determines whether a regression blocks a release. A Blocker on any supported workflow (wallet connect, checkout, auctions, admin tables) must be fixed before the release ships. Major issues enter the sprint within 30 days. Minor issues go to the reliability backlog. Exceptions are recorded in the [Known exceptions](#known-exceptions) table.

---

## Triage examples

The two examples below show how to classify and route a regression. Each demonstrates the complete set of template fields so an engineer can reproduce the failure and determine its severity without ambiguity.

---

### Example A — Critical interaction failure: checkout modal focus trap broken

**Scenario:** After a dependency update, `Shift+Tab` from the first focusable element in the checkout modal no longer wraps to the last element — focus escapes to the page behind the modal. Keyboard-only users cannot navigate all modal controls and cannot close the modal with `Escape` returning focus correctly.

**Type:** Keyboard interaction failure

**Severity:** Blocker — the checkout flow is a core task. A keyboard-only user cannot complete a purchase without a mouse.

**Route:** `/explore`
**Component / test ID:** `checkout-modal`
**Viewport:** 1280 × 800 desktop (also fails at 375 × 812)

**Assistive technology:** Reproducible without a screen reader; confirmed with NVDA 2024.1 + Firefox 128.

**Keyboard sequence to reproduce:**

1. Navigate to `/explore`.
2. Connect wallet via the nav bar button.
3. `Tab` to any "Buy Now" button and press `Enter` to open the checkout modal.
4. Confirm the modal is open and focus is inside it.
5. Press `Shift+Tab` from the first focusable element.
6. **Expected:** focus wraps to the last focusable element inside the modal (close button).
7. **Actual:** focus moves to an element behind the modal on the page.

**Automated test that must pass:**

```bash
cd frontend/elcarehub-app
npm run test:e2e -- tests/e2e/a11y-keyboard.spec.ts
# Failing test: "checkout modal traps Tab focus and Escape returns focus to the trigger"
```

**Impact:** Keyboard-only users are stranded inside the modal or forced to reload the page. The checkout workflow — a core marketplace action — is inaccessible without a mouse.

**Workaround:** None. The user must switch to a pointer device to complete checkout.

**Routing:** Assign to the engineer owning `frontend/elcarehub-app/src/hooks/useModalA11y.ts`. The fix must be verified by the existing E2E test (`a11y-keyboard.spec.ts`) passing green before the release gate.

---

### Example B — Documentation-only issue: sort icon missing long description in admin table

**Scenario:** An automated axe scan flags that the sort-direction icons in the admin listings table have no programmatic text alternative beyond `aria-label="Sort ascending"` — there is no long description associating the icon with the column being sorted. Screen reader users hear "Sort ascending" with no column context.

**Type:** Axe rule violation

**Severity:** Minor — admin users can still navigate and sort the table; the missing context is an announcement gap, not a task blocker.

**Route:** `/admin/listings`
**Component / test ID:** `admin-listings-table` (sort button within column header)
**Viewport:** 1280 × 800 desktop

**Assistive technology:** NVDA 2024.1 + Firefox 128.

**Axe finding:**

```
Rule ID:  aria-label (insufficient description — no column association)
Impact:   moderate
Element:  button.sort-icon[aria-label="Sort ascending"]
Test file: src/__tests__/a11y/AdminTable.a11y.test.tsx
```

**Keyboard sequence to reproduce:**

1. Navigate to `/admin/listings` (requires admin session).
2. `Tab` to any column header sort button.
3. Listen to screen reader announcement.
4. **Expected:** "Sort ascending, Name column" (or equivalent column name in announcement).
5. **Actual:** "Sort ascending" — no column name is announced.

**Impact:** Admin users relying on NVDA cannot tell which column will be sorted. All other table controls (row selection, pagination, action menus) remain fully keyboard-operable. No transaction or data-entry workflow is blocked.

**Workaround:** Hover the sort button with a mouse to see the tooltip; or Tab past the header to the data rows and infer column order from the first-row cell values.

**Fix guidance:** Add `aria-label="Sort {columnName} ascending"` or associate the button with its `<th>` using `aria-describedby`. Update `AdminTable.a11y.test.tsx` to assert the full label. Record this change in the Known exceptions table row for "Complex data tables (admin)" once the fix ships, clearing the Minor tracking entry.

**Routing:** Add to the reliability backlog. No release block.

---

## Related documents

- [frontend-transaction-debugging.md](../guides/frontend-transaction-debugging.md)
- [reliability/quarterly-review-process.md](../reliability/quarterly-review-process.md)
- [wallet-incompatibility.md](../runbooks/wallet-incompatibility.md)
- [Accessibility Regression issue template](../../.github/ISSUE_TEMPLATE/accessibility_regression.md)
