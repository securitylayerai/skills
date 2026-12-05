---
name: security-layer-phase-2-static-analysis
description: Phase 2 of a Security Layer Skills engagement - line-by-line static review of every first-party file and endpoint. Tools first, then the file-by-file loop with checklists, writing findings as they're found. Read-only. Load when asked to "review the code", "static analysis", or when continuing an engagement after recon.
---

# Phase 2 - Static analysis (line by line)

**Input:** ledger from phase 1 · **Output:** findings + updated ledger · **Specs:** all
of `specs/02`-`specs/13`, `specs/16`; checklists in `checklists/`

The engagement's promise: every line of first-party code read, every endpoint
reviewed. This phase delivers it. Work the ledger, not memory.

## Part A - Tools first (they sharpen, never replace, reading)

Run what's available per `tools/toolchain.md` (all optional; absence is noted, never
fatal): secret sweep (`playbooks/secrets-sweep.md`), SAST (semgrep or language-native
- brakeman/bandit/gosec), dependency audit (quick pass; the deep one is phase 4).
Raw output → `tool-output/`. Triage every hit now: tool findings become real findings
only after you verify the taint path in code - most tool output is a *lead*, not a
finding.

## Part B - The file loop

Read `defense-catalog.md` first (phase 1 seeds it): before eliminating any
candidate because "a guard handles it," check the catalog - a lane that never
reads the CSRF middleware still needs to know it exists. When your slice
contains a shared guard the catalog doesn't list, add it with file:line.

Process ledger rows in priority order (phase 1's ranking), in batches by directory
(same-package files share context and conventions). For each file:

1. **Read it fully** at its assigned depth, running `checklists/file-review.md`
   (deep: every box on every line; standard: read every line, full boxes for
   dangerous operations; light: sanity read).
2. **Apply the spec dispatch** (`SKILL.md`'s table) for whatever the file does:
   routes → `specs/06` + endpoint checklist; auth code → `specs/03`/`04`; query
   building → `specs/05`; and so on.
3. **Write findings as they're found** - `templates/finding.md`, evidence to
   `evidence/F-NNN/` (for static findings: the code trace input → sink with
   file:line). Never batch them to the end; a crash loses batched work.
4. **Update the ledger row**: status `reviewed`, depth used, one-line notes
   (defenses noted too - they feed the blocked-attacks inventory).
5. **Reclassify freely with a note**: a "utility" that parses webhook payloads
   becomes deep; the ledger records why.

For handler/route/controller files, **also complete the endpoint checklist**
(`checklists/endpoint-review.md`) per endpoint in the file, filling the ledger's
endpoint table (auth, authorization check named, tenant ids, side effects, rate
limit, idempotency).

## Part C - The cross-cutting passes (after or interleaved)

- `checklists/repo-hygiene.md` - the tree, git history, CI files.
- Authorization sweep over the endpoint table: every row must name its
  authorization check. Rows where it's "auth middleware only" are `specs/04`
  candidates - chase each.
- Known-traps pass: read `references/known-traps.md` (the seed list) and the target
  repo's `.security-layer/known-traps.md` (its own confirmed shapes, if present) and
  check every shape against the codebase (each shape names its check; most are quick
  greps). A target shape found again is a repeat finding - say so in the finding.
- Instruction-file directives noted in phase 1: verify each as a claim.

## Rules

- **Every line, at depth.** Sampling is prohibited in full mode; the ledger is the
  proof.
- **Chase across files** when a value crosses a boundary: a param into a helper
  into a query - the finding is at the sink, the evidence is the whole path.
- **Comments lie.** "The middleware handles this" is a claim - verify the
  middleware handles *this* case.
- **Don't fix anything.** Findings and fixes are separate deliverables; the fix
  belongs to the target team (or a follow-up engagement) after the report.
- **Resumability:** after every batch, the ledger reflects reality. Stop anywhere;
  the next session picks up from the next `pending` row.
- **Stack unfamiliarity:** `references/stack-guides.md` has the sinks, idioms, and
  route conventions per stack. When a language construct is unfamiliar, learn it
  before judging it.

## Exit gate

- [ ] Every ledger file `reviewed` at depth or `excluded` with reason
- [ ] Every endpoint row has auth + named authorization check (or a finding)
- [ ] All tool output triaged (verified, dismissed with note, or pending)
- [ ] Findings written with traces and evidence
- [ ] Repo-hygiene and known-traps passes done
- [ ] **Coverage-critic pass run** (below)
- [ ] Engagement log updated with stats for the coverage statement

## Coverage-critic pass (before phase exit)

A fresh reviewer - not any lane's author - reads `attack-surface.md`, the
ledger, and the defense catalog with one question: *what did the lanes not
cover?* It hunts for: entry points in the attack surface with no reviewed
endpoint row; endpoints whose rows lack the named authorization check; lanes
closed without evidence (empty notes, no findings, no verified-solid lines);
exclusions whose reason is weak; surfaces the route files mention that no lane
owned; trust-model entries with no corresponding review. It proposes coverage,
not findings. Its output: a gap list, each gap either (a) assigned to a
follow-up lane while budget allows (reserves honored - `specs/00`), or
(b) recorded in the ledger as `deferred` with its reason, disclosed in the
report's coverage statement. A run is not complete until the critic returns no
gaps or every gap is deferred-with-reason.
