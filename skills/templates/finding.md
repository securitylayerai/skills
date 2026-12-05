# Finding template - `findings/F-NNN.md`

One finding = one named attack = **one work order**. A finding file is written for two
readers: a human deciding priority (severity, blast radius) and an engineering agent
resolving it (reproduce → fix → verify). It must be self-contained - no conversation
with the finder, no re-analysis, no "as discussed". If an implementing agent needs
it, it's in the file.

Copy per finding. `NNN` assigned in discovery order. Duplicates merge into a
shape-level finding listing all locations.

```markdown
# F-<NNN> - <one-line title, the attack in plain words>

- **Severity:** Critical | High | Medium | Low | Info | none (when needs-validation)
- **Confidence:** Confirmed | Likely | Suspected | needs-validation
- **Proof basis:** executed-live | executed-lab | static-unexecuted | source-only
- **Retest:** untested | still-reproducible | fixed | cannot-confirm (<date>)
- **Fingerprint:** <stable root-cause key, `^[A-Za-z0-9][A-Za-z0-9._:/@+-]*$` - same key for
  the same root cause in every state and every run; never contains a line number,
  wave, agent, severity, or verdict>
- **Blockers:** <when needs-validation: the exact missing facts, one per line>
- **Validation plan:** <when needs-validation: the local or owner-observed check that
  would settle it - never "probe prod">
- **Category:** <OWASP Top 10 2021 code> · <OWASP API Top 10 2023 code> · <CWE-nnn>
- **Spec:** specs/<NN>-<name>.md § <section>
- **Status:** open | in-progress | fix-ready | verified | accepted-risk | false-positive
- **Found in phase:** 2 static | 3 dynamic | 4 supply-chain
- **Recent committers:** <names from `git log --format='%an' -- <files>` -
  phase 5 enrichment; who knows this code>
- **Blocks:** <finding ids that must be resolved first, if any>

## Impact - the attack

<One paragraph for a human deciding priority. Who the attacker is (unauthenticated
outsider / hostile tenant / insider / supply chain), what they do, and what they
get - worst realistic case. If it can't be said in one sentence, it isn't
understood yet.>

**Measured impact:** the attacker outcome as a number with its denominator, plus
what the defense blocked - "3 of 20 payload variants returned other-tenant rows;
17 rejected", "commands executed: 2, output returned: yes". "The attacker can
dump the table" is a claim; "3 of 20 payloads returned rows" is a measurement.
If no number is obtainable (static finding, no environment), record what was
attempted and why it is not measurable - never leave it implicit.

## Detailed specification - the flaw

<The root cause, precisely enough to fix without re-deriving it.>

- **What the code does:** the exact behavior, with the full code path - input
  field → transformation → sink, `file:line` at every hop
- **What the code should do:** the governing rule, in one sentence, citing the
  spec section above
- **Where - every location:** `file:line` / route / environment. Name the shape,
  not just the instance; the same shape in 12 places is one finding with 12
  locations. Fixes go per location.
- **Current defense:** what stops it today, or "none". If partial, say which
  half works and why the other half doesn't.
- **Preconditions for exploitation:** what must be true - account types, feature
  flags, data state, environment, network position.

## Steps to reproduce

<Numbered, exact, runnable by a stranger or an agent with no further context.
No "as before", no elided steps, secrets masked.>

1. **Setup:** accounts/data/state needed (test accounts carry the engagement's
   `test_data_prefix`); environment to run against
2. **Action:** the exact request(s) - method, path, headers, body - or UI steps,
   or the exact code path to walk for static confirmation
3. **Observe:** the vulnerable behavior at each step

**Proof observation:** the single observation that distinguishes vulnerable from
fixed - the response or state that must change when this finding is resolved.
<Dynamic findings: the exact request/response pair. Static (Likely) findings: the
code-path observation plus, where possible, how to confirm it live.>

## Evidence

<Links to evidence/F-NNN/… - transcripts, payloads, screenshots, before/after
state. Secrets masked (first 4 + last 4 characters). The minimum data that proves
the point - never a dump. **Dynamic findings carry the exact request/response
pair** (a saved transcript or HAR, not a paraphrase) under `evidence/F-NNN/`,
in reproduction order - the pair is the finding's receipt. Static findings carry
the full trace instead.>

## Suggested solution

<Actionable without re-doing the analysis. The resolving agent may deviate -
and records the deviation and why.>

- **Fix shape:** the pattern to apply and the layer it belongs in (e.g., "scope
  the lookup in the query layer via the existing scoped-find helper", "verify the
  HMAC over the raw body before parsing"). Name the **last trusted decision
  point** - the latest place the code still knows the caller's authority - and
  put the fix there: the smallest source change that enforces the invariant,
  not generic hardening around it.
- **Per location:** for each entry in *Where*, what changes there - enough to
  start implementing without re-tracing. Where locations share a root cause, one
  helper/base-class fix updates them all.
- **Governing rule:** specs/<NN>-<name>.md § <section> - <the one-line rule>.
- **Interim mitigation (optional):** a stopgap (WAF rule, proxy header check,
  temporary rate limit) that buys time while the real fix lands - marked interim,
  with the follow-up that removes it.

## Verification - acceptance test

<How the resolving agent proves it fixed. This is the definition of resolved -
not "the code looks right".>

1. Re-run the reproduction steps above; expect: <the fixed behavior - the inverse
   of the proof observation>
2. Regression check that guards it forever after: <the exact test or manual
   request, named - add it to the repo's test suite where the repo takes tests;
   assert the defense, not the implementation>
3. Re-check related findings: <ids whose verification this fix might affect>

**Resolved means:** reproduction no longer reproduces; acceptance test passes;
status updated with a Resolution note (date, what changed, deviations); the
known-trap entry exists.

## Known-trap shape

<One line: the entry for the target repo's .security-layer/known-traps.md - `### <shape>` → Rule →
Check. Written at reporting time; lands with the fix.>
```

## Field rules

- **Severity** and **Confidence** per `references/severity-and-confidence.md`. A
  Critical with Confidence `Suspected` doesn't exist - upgrade the evidence or the
  severity.
- **Proof basis** refines Confidence: `executed-live` (triggered against the
  real target this engagement), `executed-lab` (triggered in a local/lab copy),
  `static-unexecuted` (traced in code, never fired). An executed proof outranks
  a static conclusion; anything never actually triggered is at most
  Likely - never report it as triggered. `source-only` marks a
  needs-validation record whose evidence is the trace alone.
- **`needs-validation` is a record type, not a weak finding:** a complete,
  source-grounded trace blocked by a fact the engagement cannot observe (a
  deployment control, provider setting, live environment state). It carries
  **no severity**, exact `Blockers`, and a `Validation plan` (local check or
  owner-observed - never "probe prod"). Never resolve it by guessing the
  blocked fact; never present it as a low-confidence confirmed finding.
- **Fingerprint** is the root cause's stable key - the same key for the same
  root cause in every state and every run. Duplicates across lanes merge by
  fingerprint first, then by prose shape; the INDEX's shape rollup groups by
  it. Never embed line numbers, severity, agent, or verdict in it.
- **Measured impact** is required - number + denominator, or the recorded
  reason it's not measurable (see Impact).
- **Retest** records the last re-run outcome (`still-reproducible` /
  `fixed` / `cannot-confirm`, with date) - original evidence is never replaced
  or deleted, the retest appends.
- **Status lifecycle:** `open` → `in-progress` (agent picked it up) → `fix-ready`
  (code changed, awaiting verification) → `verified` (acceptance test passed).
  `accepted-risk` and `false-positive` are terminal, with the deciding human
  named. On `verified`, append a `## Resolution` note: date, what changed, any
  deviation from the suggested solution and why.
- **Steps to reproduce** must work for a stranger - the resolving agent starts from
  this section alone.
- **Fix** is the shape plus per-location guidance, not a diff. The target team
  implements; this suite points. Deviations are normal; unrecorded ones are not.
- **The acceptance test is the contract** between finder and resolver: when it
  passes, the finding is resolved, whatever the implementation looks like.
- Evidence is never deleted, even after `verified` - future engagements diff
  against it.
