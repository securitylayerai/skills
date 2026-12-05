# Severity and confidence

Every finding carries both. Severity is the damage; confidence is how sure we are
the damage is real. They are independent axes, and Critical has a minimum confidence.

## Severity

Judge impact at the worst *realistic* case, assuming the attack works as described.

| Level | Means | Typical examples |
|---|---|---|
| **Critical** | Direct compromise of data, money, or systems: an unauthenticated attacker, any tenant, or a trivially-positioned insider gets in | auth bypass, account takeover, cross-tenant read/write of sensitive data, SQLi, RCE, payment theft or forgery, stored XSS on staff surfaces |
| **High** | Real exploit path, one degree from Critical (needs a specific position, an insider, or a narrow window) | IDOR on non-sensitive records, unbounded cost amplification, secrets exposed, SSRF into internal networks, CSRF on privileged writes, supply-chain RCE-in-CI |
| **Medium** | Attack requires unusual circumstances, or the impact is contained | DoS with clear amplification, enumeration oracles, weak flags/config, log/PII leakage, missing rate limit on a low-value endpoint |
| **Low** | Defense-in-depth and hygiene gaps; not exploitable alone | missing headers, weak cookie flags, placeholder secrets, non-constant-time comparisons |
| **Info** | Observations worth recording | coverage notes, upgrade hygiene, architectural risks |

Calibration rules:

- **Comparable-software baseline:** where a meaningful comparable exists
  (similar product, same framework defaults), note what security trade-offs it
  accepts — use it to calibrate effort and severity, **never to dismiss a
  demonstrated finding**; a shared defect pattern that has mattered in
  practice strengthens the finding. Omit when no meaningful comparable exists.

- **Scope multipliers:** the same flaw is worse where more attackers can reach it —
  unauthenticated > authenticated > staff-only > internal-only. Same flaw, different
  severity by position.
- **Data class multipliers:** credentials, payment data, health data, and
  consent-bearing PII outrank operational data.
- **Money is Critical-adjacent:** anything that lets an attacker pay less, be paid
  more, or be marked paid without paying is at least High, usually Critical.
- **DoS** ranks by ease: trivially-triggered and unauthenticated outranks
  resource-heavy and authenticated.

## Confidence

| Level | Means | Requirement |
|---|---|---|
| **Confirmed** | Reproduced dynamically | Evidence: request/response or state before/after, captured |
| **Likely** | Proven by code reading | Evidence: complete trace input → sink with file:line at each hop, and the enabling precondition verified (route reachable, guard absent) |
| **Suspected** | Pattern present, trace incomplete | Evidence: the pattern and what's missing from the trace |
| **needs-validation** | Complete trace, blocked by an unobservable fact | Evidence: the full trace + exact `Blockers` + a `Validation plan`; carries **no severity** |

Rules:

- **Critical requires Confirmed or Likely.** A Suspected Critical is a homework
  assignment: finish the trace or downgrade.
- Suspected caps at Medium.
- **needs-validation is not the weakest rung — it's a different kind of record.**
  Suspected means *you haven't finished reading*; needs-validation means *you
  finished, and the deciding fact is outside what the engagement can see* (a
  deployment control, an Infisical-held env value, a provider behavior, a live
  environment state). It has no severity, exact blockers, and a validation plan
  a local check or the owner can run. It resolves by observing the fact —
  never by assuming it.
- **Source visibility:** deployment controls, proxy behavior, provider
  settings, browser/identity policy, and topology are real controls. If one is
  required to confirm or refute a finding and is absent from the repository,
  assume **neither presence nor absence** — file needs-validation naming the
  exact missing fact and the owner-observed check that would settle it.
  (An unset env flag is the classic case: the code gate is real; whether any
  environment sets it is the blocked fact.)
- Dynamic refutation of a static finding flips it to a blocked attack (with the
  mechanism named), not a silent deletion.
- "The tool said so" is not confidence. Tools produce leads; confidence comes from
  your trace or your reproduction.

## The adversarial gate (finding discipline)

Four rules that decide what becomes a finding at all — applied at calibration
time, not just at report time:

1. **Don't report what you didn't trigger.** Nothing is Confirmed unless
   actually fired this engagement (live or lab) with reproducible evidence — the
   captured request/response or command output, saved. Version/CVE matching,
   "looks injectable", database lookups, and patch diffs are *leads*, never
   proof. If you can't trigger it but suspicion remains, it's Suspected with
   the trace — don't force it.
2. **Measured impact or say why not.** Every finding carries its number with a
   denominator ("3 of 20 payloads returned rows; 17 rejected") plus what the
   defense blocked. No number obtainable → record what was attempted and why
   it isn't measurable.
3. **Priority discipline.** Low-impact oracles (user/account enumeration,
   existence checks, timing differences) and low-yield misconfigurations
   (permissive CORS) are not standalone findings — cap them at Low/Info unless
   they directly chain into account takeover, auth bypass, or mass data
   exposure; when they chain, say the chain.
4. **Zero findings is a valid outcome.** Never soften gates to manufacture
   output. A precise negative ("class X tested across surfaces Y with method Z;
   clean" — with the check that proved it) is recorded as a fact and feeds the
   blocked-attacks inventory.

## The blocked-attacks inventory

Attacks tried and cleanly defended are recorded (endpoint, attack, mechanism,
file:line). Purpose: proof of thoroughness, and the next engagement's map of what's
already known-solid. A finding that turns out blocked *during review* moves here
with its mechanism named — it stays valuable, it just stops being a finding.

## Duplicate handling

The same *shape* in many places is one finding (every location listed inside it).
The same *instance* found twice is one finding, once. Two findings with different
root causes are two findings even if they look alike — check the fix shape: same fix
shape → merge candidates.
