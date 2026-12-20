# Salt and Replay Protection — Operator & Product Guide

This document answers the questions in [Issue #1283](https://github.com/Elcare-care/elcare-care-app/issues/1283):
what a salt is, when it changes, which fields determine the deployed address,
and what happens when a deployment is retried or cancelled.

---

## What a salt is

Every `deploy_*` call requires a `salt: BytesN<32>` supplied by the creator.
The factory never uses that value directly. Instead it derives a **secure salt**:

```
secure_salt = SHA-256(creator.to_xdr() ‖ raw_salt)
```

The deployed collection address is then determined by Soroban's CREATE2-equivalent:

```
collection_address = SHA-256(factory_contract_address ‖ secure_salt)
```

The salt is **not a secret**. It is a collision-prevention mechanism, not a
password. Any observer can compute `collection_address` from `(factory, creator,
raw_salt)` before the transaction confirms, by calling the read-only
`preflight_deploy_*` functions or by reproducing the formula above.

---

## Which fields determine the deployed address

| Input | Included in address derivation? | Notes |
|---|---|---|
| Factory contract address | Yes (implicit) | Each network has a distinct factory, so the same `(creator, raw_salt)` lands at a different address on testnet vs mainnet |
| Creator address | Yes — via `creator.to_xdr()` | XDR-encodes the account type prefix + public key |
| Raw salt (`BytesN<32>`) | Yes | Chosen by the creator; must be unique per intended deployment |
| Collection kind (721, 1155, lazy) | **No** | See [Cross-kind collision](#cross-kind-collision) below |
| Collection metadata (name, symbol, max_supply, royalty_bps, …) | **No** | Metadata is stored inside the deployed contract, not in the address |
| `network_passphrase` (lazy-mint only) | **No** | Passed to the child contract for voucher-signature scoping, not for address derivation |

---

## When the salt changes

A `(creator, raw_salt)` pair is consumed the first time `deploy_*` succeeds.
The pair is **never automatically incremented** — the caller is responsible for
choosing a fresh `raw_salt` for each new collection. Practically this means:

- Call `preflight_deploy_*` before submitting a transaction. If the returned
  `errors` vector is empty (or contains only `WasmHashNotSet = 4` on a
  not-yet-configured factory), the salt is free and the deployment will succeed.
- If `errors` contains `DuplicateSalt = 10`, that `(creator, raw_salt)` pair
  has already been used. Pick a different `raw_salt`.
- Use `get_deployment_by_salt(creator, raw_salt)` to look up the address a
  previously-consumed pair deployed to.

---

## Retry behaviour (failed transaction)

Soroban transactions are atomic. If a `deploy_*` call reverts for **any** reason
before it completes — insufficient balance for the deploy fee, WASM not
registered, name validation failure, network issue — **no state is written**.
`SaltUsed` and `SaltAddress` are only written after the WASM is deployed and
the child contract is initialized successfully.

As a result:

- A failed transaction leaves the `(creator, raw_salt)` pair available.
- Retrying with **identical inputs** produces the same `secure_salt` and
  therefore the same deterministic address. The retry is indistinguishable
  from a first attempt.
- The deploy fee is **not** charged on a failed transaction (the charge happens
  inside the same atomic transaction as the deployment).

---

## Idempotent retry (already-succeeded transaction)

If a `deploy_*` call succeeds and the creator retries with the **same
`(creator, raw_salt)`** pair — for example because the client did not receive
the confirmation — the factory detects the existing `SaltAddress` entry and
returns the already-deployed address immediately. No second contract is
deployed, no additional deploy fee is charged, and `collection_count` does not
increment. A `dep_idem` event is emitted so indexers can distinguish this case
from a new deployment.

Summary:

| Scenario | deploy_* result | Fee charged again? | New registry entry? |
|---|---|---|---|
| First call, tx succeeds | Returns new address | Yes (once) | Yes |
| Retry after **failed** tx | Deploys fresh (same address) | Yes | Yes |
| Retry after **succeeded** tx (same creator + salt) | Returns existing address | No | No |

---

## Cancellation behaviour

There is no explicit "cancel deployment" operation. If a creator decides not to
proceed after a preflight:

- If no transaction was submitted, the `(creator, raw_salt)` pair remains free.
- If a transaction was submitted but failed (reverted), the pair is still free
  (see [Retry behaviour](#retry-behaviour-failed-transaction) above).
- If a transaction succeeded, the pair is consumed and the collection contract
  exists on-chain. The creator can pause the collection via `pause_collection`
  (admin-gated) but cannot un-deploy it.

---

## Cross-kind collision

`secure_salt` is derived from `(creator, raw_salt)` with no collection-kind
component. This means:

- `preflight_deploy_normal_721(creator, salt)` and
  `preflight_deploy_normal_1155(creator, salt)` predict the **same address**.
- After one kind is deployed, calling `deploy_*` for the other kind with the
  same `(creator, raw_salt)` returns the already-deployed address idempotently
  (the `SaltAddress` guard fires before any WASM deployment attempt).

**Operators deploying both a 721 and a 1155 for the same creator must use
distinct `raw_salt` values.**

---

## Cross-network replay protection

The salt itself is **not** network-scoped. Cross-network replay is prevented by
two independent mechanisms:

1. **Factory address isolation.** The deployed address formula includes the
   factory's own contract address. Because each network (testnet, mainnet,
   etc.) has a distinct factory deployment at a distinct address, the same
   `(creator, raw_salt)` produces a different `collection_address` on each
   network. A transaction signed for testnet cannot be replayed on mainnet and
   land at the same address.

2. **Voucher passphrase scoping (lazy-mint only).** `deploy_lazy_721` and
   `deploy_lazy_1155` accept a `network_passphrase: String` and forward it to
   the child contract's `initialize`. The lazy-mint contracts require every
   voucher signature to be scoped to that passphrase, so a voucher minted and
   signed for testnet cannot be redeemed on mainnet even if someone attempted
   to replay the deployment transaction.

Do **not** treat the raw salt as a network discriminator. It is an identity key
for a single `(factory, creator)` pair, not a replay fence across networks.

---

## TTL and storage expiry

The `SaltUsed` and `SaltAddress` persistent storage entries are created with:

- **TTL threshold:** 50 000 ledgers
- **TTL bump:** 100 000 ledgers

If these entries expire (i.e., are not accessed and the TTL is not renewed
before the threshold), the replay-protection record is gone. A second
deployment with the same `(creator, raw_salt)` would succeed and produce a
**second** contract at the same address — which Soroban will reject with a
host error because the address is already occupied.

Operators should monitor expiring persistent storage and call
`get_deployment_by_salt` periodically to renew TTLs on active deployments, or
use Stellar's footprint-extension tooling to bump entries before they expire.

---

## Pre-computing the address off-chain

The most reliable method is to call `preflight_deploy_*` as a read-only
simulation — it returns `predicted_address` using the exact same derivation
path as the mutating deploy call.

If you need to compute the address without an RPC call:

```typescript
import { hash, xdr, Address, Contract } from "@stellar/stellar-sdk";

/**
 * Replicates make_secure_salt and Soroban's with_current_contract derivation.
 *
 * factoryContractId — bech32m "C..." contract address string
 * creatorAccountId  — bech32m "G..." or "C..." address string
 * rawSalt           — 32-byte Uint8Array
 */
function predictCollectionAddress(
  factoryContractId: string,
  creatorAccountId: string,
  rawSalt: Uint8Array,
): string {
  // Step 1: creator.to_xdr() — ScAddress XDR encoding
  const creatorScAddress = xdr.ScAddress.scAddressTypeAccount(
    xdr.PublicKey.publicKeyTypeEd25519(
      Buffer.from(Address.fromString(creatorAccountId).toBuffer()),
    ),
  );
  const creatorXdr = creatorScAddress.toXDR();

  // Step 2: secure_salt = SHA-256(creatorXdr ‖ rawSalt)
  const secureSalt = hash(Buffer.concat([creatorXdr, rawSalt]));

  // Step 3: Soroban's CREATE2-equivalent.
  //   The Soroban host derives: SHA-256("contract" XDR preimage ‖ factory ‖ secureSalt)
  //   Use the SDK helper when available:
  return Contract.deploymentAddress(factoryContractId, secureSalt).toString();
}
```

> Note: `Contract.deploymentAddress` availability depends on stellar-sdk version.
> When in doubt, use `preflight_deploy_*` — it is free (read-only), returns the
> exact address, and also validates all inputs at the same time.

---

## Quick reference

| Question | Answer |
|---|---|
| Is the salt secret? | No. It is a collision-prevention key, fully observable. |
| Is the salt reusable between networks? | No. The factory address differs per network, so the same salt produces a different collection address. |
| Does a failed transaction consume the salt? | No. State is only written on success. |
| Does a successful retry charge the fee again? | No. The idempotency guard short-circuits before the fee transfer. |
| Can the same creator+salt deploy both a 721 and a 1155? | No. They share the same address slot. Use distinct salts. |
| How do I check if a salt is used? | `get_deployment_by_salt(creator, raw_salt)` — returns `Some(address)` if used. |
| What error code means "salt already used"? | `DuplicateSalt = 10` in `preflight_deploy_*` errors, or `Error::DuplicateSalt` from `deploy_*`. |
