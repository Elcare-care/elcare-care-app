# Wallet Incompatibility — Support Decision Tree

**Owner:** Frontend Lead · escalation → Backend Lead (network/contract config issues)  
**Severity:** HIGH — users cannot buy, bid, list, or interact with the marketplace  
**Related:** [wallet-incompatibility.md](./wallet-incompatibility.md) · [frontend-transaction-debugging.md](../guides/frontend-transaction-debugging.md) · [incorrect-deployment-config.md](./incorrect-deployment-config.md)

---

## How to use this document

A support responder works through each branch by answering the question at that node using **only observable facts** — what the user reported, what appears in Sentry, what a safe read-only diagnostic command returns. No branch requires executing a transaction, touching production secrets, or modifying any configuration.

Each leaf node names the minimum evidence to collect before escalating.

---

## Branch 1 — Determine the failure scope

**Starting question:** Is the failure affecting all users or only some users?

```
[ Wallet failure reported ]
           │
           ▼
  Is the failure affecting ALL users simultaneously?
           │
      ┌────┴────┐
     Yes        No
      │          │
      ▼          ▼
  → Branch 2   → Branch 3
  (Global       (Individual
   failure)      failure)
```

**How to tell:**
- Check `elcarehub_sales_total` in Grafana — a sudden flat line across all wallets = global.
- Check Sentry — errors starting at the same timestamp for many distinct users = global.
- A single user reporting an issue with no Sentry spike = individual.

---

## Branch 2 — Global failure path

**All users affected simultaneously. Work through these nodes in order.**

### 2a — Wrong network or passphrase

**Observable fact:** All transactions fail with `tx_bad_auth` or `network passphrase mismatch` shortly after a deployment.

```bash
# Safe read-only: confirm what network the indexer thinks it's on
curl -s http://localhost:4000/version | jq '.network'
# Expected: "testnet" or "mainnet"

# Safe read-only: confirm network passphrase the RPC node uses
# (no auth required, no state change)
stellar rpc --rpc-url "$STELLAR_RPC_URL" getNetwork 2>/dev/null | jq '.passphrase'
```

If the two values differ from `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` in the frontend deployment:
→ **State: Wrong network/passphrase (Branch D in wallet-incompatibility.md)**  
→ Minimum evidence: screenshot of Sentry errors, output of both commands above, timestamp of last frontend deployment.

### 2b — Magic.link service outage

**Observable fact:** Errors starting with `Magic.link: Failed to connect` or `MAGIC_LINK_ERROR` for email/passkey users only. Freighter users unaffected.

```bash
# Safe read-only: check Magic.link status (public endpoint)
curl -s https://status.magic.link/api/v2/status.json | jq '.status.description'
```

If degraded/outage:
→ **State: Magic.link external outage**  
→ Post fallback message (template in [wallet-incompatibility.md §B](./wallet-incompatibility.md)).  
→ Minimum evidence: Magic.link status page URL + status description, Sentry error count.

### 2c — Contract address mismatch

**Observable fact:** All transaction simulations fail with `Error(Contract, #N)` or `invoke_contract failed` for a contract ID that does not match the deployed address.

```bash
# Safe read-only: compare what the frontend is configured to use vs what is actually deployed
stellar contract invoke \
  --id "$MARKETPLACE_CONTRACT_ID" \
  --rpc-url "$STELLAR_RPC_URL" \
  -- version 2>/dev/null
# Expected: "1.1.0" (not an error)
```

If the command errors (contract not found on network):
→ **State: Wrong contract ID in deployment config**  
→ Escalate immediately to Backend Lead. See [incorrect-deployment-config.md](./incorrect-deployment-config.md).  
→ Minimum evidence: output of the command above, the value of `NEXT_PUBLIC_CONTRACT_ID`, the timestamp of last deployment.

### 2d — SDK incompatibility after a deploy

**Observable fact:** Transaction errors began exactly at a deployment timestamp and affect a specific error type (e.g. `InvalidTransaction`, `tx_bad_format`, `tx_insufficient_fee`).

```bash
# Safe read-only: check if @stellar/stellar-sdk versions differ between frontend and indexer
node -e "
  const f = require('./frontend/elcarehub-app/package.json');
  const i = require('./indexer/package.json');
  console.log('Frontend SDK:', f.dependencies['@stellar/stellar-sdk']);
  console.log('Indexer SDK:', i.dependencies['@stellar/stellar-sdk']);
"
```

If versions differ:
→ **State: SDK version drift (Branch C in wallet-incompatibility.md)**  
→ Minimum evidence: output of above, git log of `package-lock.json` changes in the failing deploy, Sentry error type and first occurrence timestamp.

---

## Branch 3 — Individual failure path

**One user (or a small subset) is affected. Work through these nodes in order.**

### 3a — User rejected the transaction

**Observable fact:** Sentry shows `USER_REJECTED_ERROR` or `Transaction was rejected in your wallet` for a single session.

This is not a defect. The user cancelled the wallet popup.

→ **State: User-cancelled transaction**  
→ No action required. User message: "Transaction was rejected in your wallet. Please try again and approve the request in your wallet extension."  
→ No escalation needed. No evidence to collect.

### 3b — Freighter extension not installed or disabled

**Observable fact:** User reports "Please install the Freighter wallet extension" or the UI shows no wallet connection option. Sentry shows `Freighter not installed` or `window.stellar is undefined`.

**Safe user-facing diagnostic steps (no support tooling required):**
1. Ask the user to open their browser and visit `chrome://extensions` (Chrome) or `about:addons` (Firefox).
2. Ask the user whether the Freighter extension is listed and enabled.
3. If listed and enabled, ask the user to open the browser console and run: `console.log(typeof window.freighter)` — expected output: `"object"`.

→ **State: Extension not installed or disabled**  
→ Direct user to install Freighter at https://freighter.app.  
→ Minimum evidence (for repeat escalations only): browser and OS version, whether the extension is installed, `window.freighter` console output.

### 3c — Freighter on wrong network

**Observable fact:** User reports "wrong network" in Freighter or transactions fail with `network passphrase mismatch` for a single user. Other users are unaffected.

**User-facing diagnostic:** Ask the user to open Freighter → Settings → Network and report which network is selected.

If the network is wrong:
→ **State: User's Freighter set to wrong network**  
→ User message: "Your Freighter wallet is connected to a different Stellar network. Please open Freighter → Settings → Network and select [Testnet/Mainnet]. Reload the page after switching."  
→ No escalation needed.

### 3d — Account mismatch / wrong account selected

**Observable fact:** User reports that the transaction succeeds for one account but not another, or they own the NFT but cannot list/transfer it.

**Safe user-facing diagnostic:**
1. Ask the user to open Freighter and confirm which account is active (the account address shown at the top).
2. Ask the user to compare that address to the address shown on their profile page in ElcareHub.
3. If the addresses differ, the user has the wrong account selected in Freighter.

→ **State: Account mismatch**  
→ User message: "Your wallet is connected with a different account than your ElcareHub profile. In Freighter, switch to the account ending in [last 4 chars of their profile address] and reload the page."  
→ No escalation needed.

### 3e — Signing rejected by wallet (not user-initiated)

**Observable fact:** Sentry shows `WalletSigningError` or `Failed to sign transaction` but NOT `USER_REJECTED_ERROR`. The user reports they did not tap "Reject" — the wallet just showed an error.

**Safe read-only diagnostic:**
```bash
# Check Sentry for the specific error message in the failing session
# Filter: tags.context = "wallet", tags.error_type != "USER_REJECTED"
```

Common causes:
- Freighter version is too old (see minimum version in `docs/guides/frontend-transaction-debugging.md`)
- Transaction simulation returned an error (the wallet shows a warning and the user may still sign, but some versions reject automatically)
- Magic.link session expired

→ **State: Signing rejected non-interactively**  
→ Minimum evidence: Sentry event ID, Freighter version (ask the user to check Freighter → About), error message text, whether the error is for Freighter or Magic.link.  
→ Escalate to Frontend Lead if Freighter version is current.

### 3f — App state stale (transaction sequence number expired)

**Observable fact:** User reports `Please refresh the page and try again` or `tx_bad_seq`. The error clears after a page reload.

This happens when the user's browser tab has been open for a long time and the account's sequence number on-chain has advanced since the transaction was built.

→ **State: Stale app state**  
→ User message: "Please refresh the page and try the transaction again."  
→ No escalation needed. If the same user reports this repeatedly, escalate to Frontend Lead (may indicate the frontend is caching sequence numbers too aggressively).

---

## Evidence collection guide

Each escalation should include the following minimum set. Collect only what is listed — do not ask users for private keys, seed phrases, full `.env` files, or any credential.

| Escalation type | Minimum evidence |
|---|---|
| Global network/passphrase failure | Sentry error type + count, indexer `/version` output, `getNetwork` RPC output, last deployment timestamp |
| Magic.link outage | Magic.link status URL + status text, Sentry error count + first occurrence |
| Wrong contract ID | `stellar contract invoke -- version` output, frontend `NEXT_PUBLIC_CONTRACT_ID` value (the address only, not any key), deployment timestamp |
| SDK version drift | Both SDK version strings, `git log` of `package-lock.json` from failing deploy |
| Freighter extension issue (escalated) | Browser + OS, Freighter version, `window.freighter` console output, Sentry event ID |
| Signing rejected non-interactively | Sentry event ID, Freighter or Magic.link version, error message text |
| Magic.link session expired | Sentry error type, user's last login timestamp (from Magic.link dashboard — not user-visible data) |

**Never collect:**
- Stellar private keys (`S…`)
- Magic.link session tokens or API keys
- Full database connection strings
- Full `.env` or `.env.local` file contents
- Browser passwords or keychains

---

## Safe diagnostics quick reference

All commands below are read-only and produce no on-chain state changes.

```bash
# Confirm indexer network identity
curl -s http://localhost:4000/version | jq '{network, app, build_sha}'

# Confirm contract is reachable and on expected version
stellar contract invoke \
  --id "$MARKETPLACE_CONTRACT_ID" \
  --rpc-url "$STELLAR_RPC_URL" \
  -- version 2>/dev/null

# Confirm contract is not paused
stellar contract invoke \
  --id "$MARKETPLACE_CONTRACT_ID" \
  --rpc-url "$STELLAR_RPC_URL" \
  -- is_paused 2>/dev/null

# Check Magic.link API key validity (replace with real key — do not commit)
# curl -s "https://api.magic.link/v1/auth/user/public" \
#   -H "X-Magic-Secret-Key: $MAGIC_API_KEY" | jq '.status'

# Check Magic.link status (public, no key required)
curl -s https://status.magic.link/api/v2/status.json | jq '.status.description'

# Check SDK versions across workspaces
node -e "
  const f = require('./frontend/elcarehub-app/package.json');
  const i = require('./indexer/package.json');
  console.log('Frontend @stellar/stellar-sdk:', f.dependencies['@stellar/stellar-sdk']);
  console.log('Indexer @stellar/stellar-sdk:', i.dependencies['@stellar/stellar-sdk']);
"
```

---

## Related

- [wallet-incompatibility.md](./wallet-incompatibility.md) — full runbook with fix procedures and rollback steps
- [incorrect-deployment-config.md](./incorrect-deployment-config.md) — wrong contract ID or network config
- [frontend-transaction-debugging.md](../guides/frontend-transaction-debugging.md) — transaction lifecycle, error code mapping
- [support-triage.md](../guides/support-triage.md) — safe diagnostic collection and severity classification
