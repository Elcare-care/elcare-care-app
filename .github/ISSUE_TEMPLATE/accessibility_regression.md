---
name: Accessibility Regression
about: Report a failed axe scan, keyboard trap, or screen reader interaction failure
title: "[A11Y] "
labels: a11y, regression
assignees: ''
---

## Summary

<!-- One sentence: what failed and where. -->

---

## Classification

- **Type**
  - [ ] Axe / automated rule violation
  - [ ] Keyboard interaction failure (focus trap, Tab order, Escape, focus return)
  - [ ] Screen reader announcement failure
  - [ ] Contrast or color-only information
  - [ ] Other (describe below)

- **Severity** — see [severity definitions](../../docs/accessibility/ACCESSIBILITY.md#severity-definitions)
  - [ ] **Blocker** — core task impossible without mouse/sight (fix before release)
  - [ ] **Major** — task completable with undue burden (fix within 30 days)
  - [ ] **Minor** — cosmetic or edge-case announcement gap (backlog)
  - [ ] **Exception** — third-party or platform limitation (review quarterly)

---

## Location

| Field | Value |
|-------|-------|
| **Route / pathname** | e.g. `/explore`, `/listings/42`, `/checkout` |
| **Component / test ID** | e.g. `checkout-modal`, `buy-now-button` |
| **Viewport** | e.g. 1280 × 800 desktop · 375 × 812 mobile |

---

## Assistive Technology

| Field | Value |
|-------|-------|
| **Screen reader** | e.g. NVDA 2024.1 + Firefox 128 · VoiceOver + Safari 17 · none |
| **Browser** | e.g. Chrome 126 · Firefox 128 · Safari 17 · Edge 126 |
| **Input method** | Keyboard-only · pointer · touch · switch access |

---

## Axe / Automated Finding (if applicable)

```
Rule ID:    e.g. button-name · color-contrast · aria-required-children
Impact:     critical | serious | moderate | minor
Element:    CSS selector or outerHTML snippet
Test file:  tests/e2e/a11y.spec.ts  OR  src/__tests__/a11y/CheckoutModal.a11y.test.tsx
```

Paste the full axe violation object if available:

```json

```

---

## Keyboard Sequence to Reproduce

<!-- List exact key presses. Start from page load or a stable navigation point. -->

1. Navigate to `<route>` via address bar.
2. Press `Tab` to reach `<element>`.
3. Press `Enter` / `Space` to activate.
4. Expected: focus moves to `<target>` and `Escape` closes the modal returning focus to `<trigger>`.
5. Actual: `<what happened instead>`.

---

## Screen Capture

<!-- Attach a screenshot or short screen recording.
     For keyboard issues, a screen recording showing focus indicators is preferred.
     Redact any personal data visible on screen. -->

---

## Impact Assessment

| Field | Value |
|-------|-------|
| **User impact** | Who is blocked and how (e.g. "keyboard-only users cannot submit the checkout form") |
| **Affected workflows** | e.g. connect wallet, checkout, filters, auctions, admin tables |
| **Frequency** | Reproducible on every load · intermittent · only on mobile |

---

## Workaround

<!-- Describe any workaround available until the fix ships.
     State explicitly if no workaround exists (Blocker). -->

---

## Reproduction Commands

```bash
# Unit a11y (jest-axe)
cd frontend/elcarehub-app && npm run test:a11y

# E2E a11y (axe-core/playwright)
cd frontend/elcarehub-app && npm run test:e2e -- tests/e2e/a11y.spec.ts

# E2E keyboard walkthrough
cd frontend/elcarehub-app && npm run test:e2e -- tests/e2e/a11y-keyboard.spec.ts
```

Paste relevant test output here:

```

```

---

## Related

<!-- Link any related issues, PRs, or audit checklist items. -->

- Audit checklist: `docs/accessibility/ACCESSIBILITY.md`
- Known exceptions table: `docs/accessibility/ACCESSIBILITY.md#known-exceptions`

---

## Internal Use (maintainers)

- [ ] Severity confirmed:
- [ ] Assigned to:
- [ ] Linked to audit cycle:
- [ ] Added to known-exceptions table (if Exception):
- [ ] Fix verified in CI (`npm run test:a11y` + E2E gate):
- [ ] `ACCESSIBILITY.md` last-updated date bumped:
