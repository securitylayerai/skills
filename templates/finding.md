# Finding template — `findings/F-NNN.md`

Copy per finding. `NNN` is assigned in discovery order (F-001, F-002…). One finding =
one named attack; duplicates merge into a shape-level finding listing all locations.

```markdown
# F-<NNN> — <one-line title, the attack in plain words>

- **Severity:** Critical | High | Medium | Low | Info
- **Confidence:** Confirmed | Likely | Suspected
- **Category:** <OWASP Top 10 2021 code> · <OWASP API Top 10 2023 code>
- **Spec:** specs/<NN>-<name>.md § <section>
- **Status:** open | fixed | accepted-risk | false-positive
- **Found in phase:** 2 static | 3 dynamic | 4 supply-chain

## The attack

<One paragraph: who the attacker is (unauthenticated outsider / hostile tenant /
insider / supply chain), what they do, and what they get. If it can't be said in
one sentence, it isn't understood yet.>

## Where

<Every location: file:line, route, endpoint, environment. Name the shape, not
just the instance — "caller-supplied id reaches an unscoped lookup" not "line 40".>

## Current defense

<What stops it today, or "none". If partially defended, say which half works.>

## Reproduction

<Dynamic (Confirmed): the exact requests — method, path, headers (secrets
masked), body — and the observed responses, or the state before/after.>

<Static (Likely): the full trace — input field → transformation → sink, with
file:line at each hop, and the precondition that makes it exploitable.>

## Evidence

<Links to evidence/F-NNN/… files. Secrets masked (first 4 + last 4). Minimum data
that proves the point — never a dump.>

## Blast radius

<What an attacker gains at worst: data classes, money, privilege, reach. Who is
affected (all users / one tenant class / staff).>

## Fix

<The shape of the fix and the layer it belongs in. Reference the spec section that
governs it. If interim mitigations apply while the real fix lands, name them as
interim.>

## Regression check

<The request or test that proves it fixed — the check that will run in future
engagements and code reviews. This is what goes into references/known-traps.md.>

## Known-trap shape

<One line: the shape for references/known-traps.md (### <shape> → Rule → Check).>
```

## Field rules

- **Severity** and **Confidence** per `references/severity-and-confidence.md`. A
  Critical with Confidence `Suspected` doesn't exist — upgrade the evidence or the
  severity.
- **Where** lists *every* location. A finding merged from duplicates keeps all
  locations under one title.
- **Reproduction** must work for a stranger: no "as before", no elided steps.
- **Fix** is the shape, not a diff. The target team implements; this suite points.
- **Status** changes when re-tested (a fixed finding keeps its file; status flips
  and the re-test date is noted in reproduction).
