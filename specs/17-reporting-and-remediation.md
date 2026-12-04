# 17 — Reporting and remediation

**Templates:** `templates/report.md`, `templates/finding.md` ·
**Calibration:** `references/severity-and-confidence.md` ·
**Run:** `prompts/phase-5-report.md`

The report is the product. A finding nobody understands, nobody reproduces, or nobody
can act on is a finding that will still be live next year.

## The report

Structure per `templates/report.md`:

1. **Executive summary** — what an attacker could do today, in the operator's
   language: data, money, access. No CVE numbers, no jargon. Lead with the worst
   three.
2. **Scope and coverage** — computed from the ledger: files inventoried/reviewed/
   excluded, endpoints inventoried/reviewed, environments exercised. If coverage was
   reduced (surface-scan mode, unreachable runtime), it says so in the first
   paragraph of scope, not a footnote.
3. **Findings by severity** — each is a finding file rendered inline, sorted by
   severity, ties by exploit ease.
4. **Blocked attacks** — what was tried and defended, with file:line. This is the
   proof of thoroughness and the map of what *not* to re-litigate next time.
5. **Remediation roadmap** — ordered, effort-estimated, dependency-aware.
6. **Known-traps additions** — the shapes this engagement added.

## Findings

Per `templates/finding.md`, non-negotiables:

- **A named attack.** An attacker, an action, a result. If it can't be said in one
  sentence, it isn't understood yet.
- **Reproduction.** The exact request(s)/steps — someone else must be able to run
  it and see the same result. For code-path findings (not dynamically confirmed),
  the trace: input field → transformation → sink, with file:line at each hop.
- **The fix shape.** Not a patch, but the shape of the fix and where it belongs
  (which layer, which pattern). Name the spec section that governs it.
- **The regression check.** The request or test that proves it fixed — this is what
  turns a finding into a permanent improvement (the known-traps check).
- **Evidence referenced, not inlined** — `evidence/F-NNN/`, secrets masked.

## Calibration pass

Before the report is final (`prompts/phase-5-report.md` walks this):

- Severity + confidence against the rubric; Criticals must be Confirmed or Likely
  with a complete trace.
- Duplicates merged to shapes with all locations.
- Suspecteds either upgraded (trace completed) or downgraded to follow-ups.
- Every finding's spec/category tag present (feeds standards mapping).

## Remediation guidance

Order fixes by risk-reduction-per-effort, and prefer shapes over spots:

1. **Unauthenticated criticals first** (anyone can do it).
2. **Horizontal fixes over point fixes:** when the same shape appears in N places, fix
   the shape (a scoped-lookup helper, a guard in the base controller, a serializer
   allowlist) — and add the known-trap entry so it can't return.
3. **Defense in depth where the primary fix is slow:** interim mitigations (a WAF
   rule, a proxy header check, a temporary rate limit) buy time and are named as
   interim.
4. **Re-test protocol:** each finding names its regression check; after fixes land,
   re-running the checks (a targeted re-engagement, not a full one) closes the loop.

## Known-traps loop

Every confirmed finding adds a shape to `references/known-traps.md` — one line for
the shape, the rule new code must follow, and the check that proves it. This is how
the engagement's value compounds: the next engagement (and the next code review)
starts from everything this one found. The trap goes in **the same PR as the fix, or
when its story is filed if the fix comes later** — never "later, maybe".

## Non-findings

Record these distinctly: theoretical issues needing future code to matter
(follow-ups), style observations, blocked attacks (defenses), coverage gaps (pending
work). Mixing them into findings inflates the count and buries the real ones.
