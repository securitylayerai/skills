# Playbook - race conditions

**Spec:** `specs/11` · **Requires:** authorized environment, prefixed test accounts ·
**Rule:** never race real users or real money.

## Where to race (from the static pass)

The static pass marks every check-then-act it finds. Race those first:

- Quota/entitlement checks (check remaining → act → decrement)
- One-time value redemption (coupon, token, invite, gift, code)
- Balance/credit spend (check sufficient → charge)
- Find-or-create on a natural key (check absent → insert)
- Withdraw/refund (check paid → refund)
- Any "if not exists then" without a unique constraint behind it

## The burst

Per candidate, fire **N concurrent identical requests** as one prefixed test
account:

- N = 20-100 (start 20; escalate only if results are ambiguous)
- All requests as close to simultaneous as possible: parallel connections, no
  serialization by a single client (see the recipe below)
- Where the product provides an idempotency key: send the *same* key in all (the
  point is whether it's honored); where it doesn't: that's the finding candidate
- Measure the *state*, not the responses: count rows, sum charges, check the
  remaining quota

### Recipe (any POSIX shell)

```bash
# burst.sh <url> <count> [idempotency-key]
URL=$1; N=$2; KEY=${3:-}
seq "$N" | xargs -P "$N" -I{} curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST "$URL" \
  -H "Cookie: session=$SESSION" \
  ${KEY:+-H "Idempotency-Key: $KEY"} \
  -H 'Content-Type: application/json' \
  -d @payload.json | sort | uniq -c
# then compare state: SELECT COUNT(*) ... where name like 'redteam-%'
```

(Python/Node equivalents fine - the requirements are true parallelism and
state-based verification.)

## Verdict rules

- **Race proven:** effect count > 1 for a once-only action (or over-spend beyond
  balance, or duplicate insert on a unique-ish key). N=20 with 2+ effects is
  proof; don't escalate N for sport.
- **Defended:** exactly one effect across multiple bursts, *and* the mechanism is
  visible in code (unique constraint, atomic `UPDATE ... WHERE`, lock, serialized
  transaction). Name the mechanism in the blocked-attacks inventory.
- **Ambiguous:** inconsistent results across runs - re-run once; if still mixed,
  file as Suspected with the mixed evidence (the inconsistency is itself signal).

## One-time token reuse (special case)

Redeem a single-use token concurrently (or sequentially twice): exactly one
redemption must count. Sequential double-redeem catches the naive bug; concurrent
catches the TOCTOU even when a flag check exists.

## Money double-spend (special case)

With test cards only: two concurrent checkouts of the same test item/coupon/balance.
Compare processor records vs local state - the processor's record is truth
(`specs/11`).

## Evidence

The burst command line, the response-code histogram, and the state measurement
before/after (count/sum query or admin screen capture). Timestamps for the burst.
If race proven: which requests overlapped (even approximate ordering is enough for
the finding).

## Common outcomes

- Coupon/quota race without atomic check: High
- Double-submit creating duplicate paid state: High
- One-time token redeemable twice: Medium-High
- Balance over-spend: High
- Defended via unique constraint (visible in code): blocked-attacks inventory
