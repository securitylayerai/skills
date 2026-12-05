# 11 - Business logic and race conditions

**OWASP:** A04:2021 Insecure Design · **API Top 10:** API6:2023 Unrestricted Access to
Sensitive Business Flows · **ASVS:** V11 · **WSTG:** BUSL ·
**Playbook:** `playbooks/race-conditions.md`

The attacker's goal: use the system exactly as designed, but in an order, quantity, or
combination nobody intended - pay less, get more, act twice, or skip a step.

## Money and quantities

- **A price or amount taken from the request.** The server computes every price, total,
  and discount from its own data; a client value is at most checked against it. Tax,
  shipping, currency, and quantity×unit checks included.
- Negative quantities/prices; zero-cost items; integer overflow on quantity or totals
  (also: float money vs integer cents).
- Currency confusion: paying in a cheaper currency than the display, or a
  client-selected currency code with server-side pricing.
- Coupons/discounts: reuse (single-use enforced where claimed), stacking, expired but
  accepted, cross-tenant codes, percentage floors.
- Refunds: more than paid; after partial use; double refunds; refund to a different
  instrument.
- Credits/balances: concurrent spend racing the balance check.

## Payment processor integration

- **A payment marked paid on the processor's HTTP success or the outer order status.**
  Processors answer 2xx with declines inside (a declined capture inside a completed
  order; a session object reporting success while the intent failed). Mark paid only
  when the processor's own record of the money says so - read back the authoritative
  status. No payment method is exempt.
- Webhook vs redirect: which one marks paid? Both must be idempotent and signature-
  verified (`specs/06`), and neither should trust a client-side "success" redirect.
- Amount tampering between the checkout page and the processor call.

## Workflow and state

- Steps skippable out of order (confirm without create; use without accept; export
  before verification).
- State machine violations: cancel after completion; reopen a closed case; edit after
  lock.
- Duplicate submission: double-click create, replayed idempotent-ish requests, back-
  button re-submits (idempotency keys or unique constraints).
- Expiry checks: offer/trial/session expiry enforced server-side at use, not computed
  once and trusted.
- Entitlement enforcement in the wrong layer: plan limits checked in the UI or a
  wrapper while the endpoint accepts anything (`specs/04`'s confused deputy).
- One-time values: coupons, tokens, credits, invites - consumed exactly once
  atomically.

## Race conditions (TOCTOU)

Check-then-act with a gap in between. The patterns:

- Check quota/balance → act → decrement. Concurrent requests all pass the check.
- Check existence → create (unique names/labels; two callers both miss and both create).
- Read state → write state (counters, likes, inventory) without atomic increment.
- Token redemption: two concurrent redeems of a single-use token.
- Anywhere "if not exists then insert" isn't backed by a unique constraint +
  conflict handling.

**How to prove safely:** the playbook bursts prefixed test accounts and measures with
counters; never race real users' money. Expect either atomicity (row locks, unique
constraints, serialized transactions, `UPDATE ... WHERE`-style atomic decrements,
idempotency keys) or a demonstrated race.

## Consent and irreversibility

- **A confirmation/consent flag supplied by the caller** (or by a model - `specs/16`)
  treated as the user's approval for an irreversible or outbound action. Consent must
  reach the server from the user through a path the caller can't just *assert*.
- Irreversible actions (send, publish, delete, disconnect, transfer) verify their own
  preconditions at the moment of acting, not on the page that led there.

## How to review (static)

1. Follow the money: every amount, price, coupon, refund, credit - who computes it,
   where is it taken from the request?
2. For every state change: is there a state machine? Which transitions are enforced,
   at which layer? What's skipped by direct API calls?
3. For every "if": is the check and the act atomic? What happens twice, concurrently?
4. For every one-time value: what makes it once?
5. Read the code as a malicious user of the product would: what would I do twice, out
   of order, or with a different number?

## Probes (dynamic)

- Quantity/price tampering on every money endpoint (checkout, update, coupon) with
  minimal amounts on test cards.
- Double-submit (rapid duplicate), out-of-order steps via direct API calls, replayed
  webhook (idempotency).
- Concurrency bursts per the playbook on: quota endpoints, one-time tokens,
  create-if-absent, balance/coupon spend.

## Evidence to capture

Before/after state (balance, order status), the request sequence (timing matters for
races - include timestamps or a note on how the burst was fired), processor records
vs local state for payment findings.

## Severity defaults

- Pay less / refund more / mark paid without payment: **Critical**
- Coupon/quota/entitlement bypass via race: **High**
- Double-submit creating duplicate money-adjacent state: **High**
- Workflow step skipped with moderate impact: **Medium**
- Race that only duplicates harmless data: **Low**
- Caller-supplied consent accepted as approval: **High** (irreversible actions)
