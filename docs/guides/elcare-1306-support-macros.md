# Support Response Macro Library

Short, consistent first responses for common support categories. Each macro
identifies severity or routing, avoids irreversible promises, and asks only
for privacy-safe evidence. Companion to
[`support-triage.md`](./support-triage.md), which defines severity levels,
escalation paths, and safe diagnostic collection.

## How to use these macros

1. Pick the macro that matches the report; replace every `[bracketed]`
   placeholder before sending.
2. Keep the severity/routing line — it tells the user who owns the case and
   how quickly we aim to respond (see Severity Classification in the triage
   guide).
3. Never promise an outcome we cannot reverse or guarantee: no refunds,
   reversals, un-hides, or timelines beyond the severity response target.
   Say what we will check, not what the result will be.
4. **Never ask for a private key (`S...`), seed/recovery phrase,
   Magic.link session token, API key, or a URL containing auth parameters.**
   If a user pastes one, tell them to rotate that credential immediately and
   redact it from the thread before continuing.
5. Safe evidence only: transaction hash, public address (`G...`), request
   ID, error code/message, network, wallet type, approximate time (UTC),
   and screenshots with secrets and URL parameters redacted.

---

## 1. Wallet connection failure

**Severity / routing:** Medium (High if it blocks a time-sensitive
transaction) — Frontend Lead, `#support`.

**Opening:**
> Thanks for reporting this, and sorry for the trouble connecting your
> wallet. We've logged this as a [Medium/High] case with our frontend team.

**Data we need:**
> To investigate, could you share: your wallet type (e.g. Freighter,
> Magic.link), the network selected in the wallet and in the app
> (testnet/mainnet), your public address (`G...`), the exact error message
> shown, and roughly when it happened (UTC)? Please don't share your
> private key or seed phrase — we will never ask for those.

**Safe next step:**
> In the meantime, please check that the wallet network matches the app
> network, then refresh the page and try connecting once more. If it still
> fails, send us the details above and we'll trace it from our side.

**Escalation:**
> If this is blocking a transaction you need to complete urgently, tell us
> and we'll raise the severity and escalate to the backend team.

**Closing:**
> We'll update you here once we've checked the connection logs. Thanks for
> your patience.

## 2. Wrong network / network mismatch

**Severity / routing:** Low–Medium — Frontend Lead, `#support`.

**Opening:**
> Thanks for flagging this. It sounds like a network mismatch, which we
> can usually confirm quickly.

**Data we need:**
> Could you confirm which network your wallet is set to and which network
> the app shows, plus your public address (`G...`) and a screenshot of the
> message with any URL parameters hidden?

**Safe next step:**
> Please switch the wallet to [testnet/mainnet] to match the app, then
> retry. Note that assets and balances are separate per network, so a
> balance on one network won't appear on the other.

**Escalation:**
> If both already match and the error persists, we'll escalate this as a
> wallet-connection case to the frontend lead.

**Closing:**
> Let us know whether switching networks resolved it, and we'll close or
> escalate from there.

## 3. Transaction pending / stuck

**Severity / routing:** Medium (High if funds are locked or many users are
affected) — Backend Lead (indexer), `#alerts` if systemic.

**Opening:**
> Thanks for sending this in. We've logged it as a [Medium/High] case and
> will check the transaction state on-chain first.

**Data we need:**
> Could you share the transaction hash, network, wallet type, your public
> address (`G...`), and the approximate submission time (UTC)?

**Safe next step:**
> Please don't resubmit the transaction yet — if the original confirms, a
> second submission could duplicate it. We'll confirm whether it landed,
> is still pending, or was dropped, then advise the safe next step.

**Escalation:**
> If the transaction is confirmed on-chain but not reflected in the app,
> we'll escalate to the indexer team; if it was dropped, we'll confirm
> when it's safe to retry.

**Closing:**
> We'll reply here with the confirmed state. We can't speed up network
> confirmation, but we will tell you exactly where it stands.

## 4. Transaction failed

**Severity / routing:** Medium (High if funds moved unexpectedly) —
Frontend Lead for UI errors, Backend Lead (contracts) for contract errors.

**Opening:**
> Sorry this transaction didn't go through. We've logged it as a
> [Medium/High] case and will decode the failure before suggesting a retry.

**Data we need:**
> Could you share the transaction hash (if one was created), the error
> code or message shown, network, wallet type, and your public address
> (`G...`)?

**Safe next step:**
> A failed transaction does not transfer funds, though network fees may
> still apply. Once we've confirmed the cause — for example insufficient
> balance for the amount plus fees — we'll tell you what to adjust before
> retrying.

**Escalation:**
> If the error points to a contract issue rather than balance or
> authorization, we'll escalate to the contracts team and security lead.

**Closing:**
> We'll update you with the cause and the safe retry steps. Thanks for
> reporting it with the details above.

## 5. Balance or payout discrepancy

**Severity / routing:** High until arithmetic error is ruled out — Backend
Lead (contracts), Security Lead looped in immediately.

**Opening:**
> Thanks for raising this — we treat any balance or payout discrepancy as
> High severity until we've verified the numbers.

**Data we need:**
> Could you share the sale/settlement transaction hash, the public
> addresses involved (`G...`), the amount you expected, the amount you
> received, the network, and a screenshot of the balance or payout screen?

**Safe next step:**
> We'll pull the on-chain payout breakdown and check it line by line
> (platform fee, royalty split, minimum-balance reserve). We can't promise
> an adjustment before that check, but we will share the full breakdown.

**Escalation:**
> If the on-chain figures don't add up, this goes straight to the security
> lead; if the chain is correct but the app displays something else, we'll
> file it as a display bug with the raw figures attached.

**Closing:**
> We'll reply with the verified breakdown and next steps. Please don't
> move funds based on the displayed figure until we've confirmed it.

## 6. Moderation hold / appeal

**Severity / routing:** Medium — Moderation team; Backend Lead (indexer)
only after a written moderation decision.

**Opening:**
> Thanks for appealing. We've logged this with the moderation team as a
> Medium case; they review appeals against the content policy.

**Data we need:**
> Could you share the token ID or collection contract address, the CID of
> the content, the moderation notice you received, and your public address
> (`G...`)? Please don't send identity documents unless we specifically
> request them through a secure channel.

**Safe next step:**
> Please don't re-upload the same content while the appeal is open — a
> re-upload doesn't clear an existing hold. The moderation team aims to
> review within one business day.

**Escalation:**
> If the appeal is upheld, the moderation team will instruct the backend
> team to clear the hold; if it's rejected, you'll receive the specific
> policy clause behind the decision. We can't promise either outcome in
> advance.

**Closing:**
> We'll notify you here once the moderation team has decided. Thanks for
> your patience.

## 7. Privacy / data request

**Severity / routing:** Medium (High if personal data may have been
exposed) — Moderation/privacy owner, Security Lead if exposure is possible.

**Opening:**
> Thanks for contacting us about your data. We've routed this to our
> privacy owner as a [Medium/High] case.

**Data we need:**
> Could you tell us what data you're asking about (for example profile
> details, listing metadata, or support records) and the public address
> (`G...`) or account identifier it relates to? Please don't send
> passwords, private keys, or seed phrases — we don't need them to handle
> a data request.

**Safe next step:**
> We'll confirm what we hold, what can be corrected or removed, and what
> must be retained (for example public on-chain records, which we cannot
> alter or delete). We'll explain each category before acting.

**Escalation:**
> If you believe your data was exposed to someone else, tell us right away
> so we can escalate to the security lead and contain it first.

**Closing:**
> We'll reply with the outcome for each category of data. Thanks for
> raising this with us.

## 8. Suspected compromise / secret shared

**Severity / routing:** Critical — Security Lead immediately, `#alerts`.

**Opening:**
> Thanks for telling us quickly — we're treating this as Critical and
> have escalated it to our security lead.

**Data we need:**
> Could you share your public address (`G...`), what was shared or
> exposed (without pasting the secret itself again), roughly when, and
> any transaction hashes you don't recognize?

**Safe next step:**
> If a private key or seed phrase was shared anywhere, assume that wallet
> is compromised: create a brand-new wallet, move any remaining funds to
> it, and stop using the old one. We can never recover or reverse
> transactions signed with a leaked key, so speed matters more than
> waiting for our reply.

**Escalation:**
> Our security lead will check for unauthorized activity tied to the
> address and advise on containment. We will never ask you to send the
> secret to us to "verify" it.

**Closing:**
> Please confirm once funds are moved to a new wallet, and we'll continue
> the investigation from there.

---

## Change Log

| Date | Change |
|---|---|
| 2026-12-22 | Initial macro library (Issue #1306): wallet, network, transaction, payout, moderation, privacy, and compromise macros |
