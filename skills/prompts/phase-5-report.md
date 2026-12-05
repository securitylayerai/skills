---
name: security-layer-phase-5-report
description: Phase 5 of a Security Layer Skills engagement - assemble, calibrate, and deliver the report; update the target repo's known traps. Load when asked to "write the security report", "summarize findings", or when an engagement's phases are done.
---

# Phase 5 - Report

**Input:** findings + ledger + evidence · **Output:** `report.md` +
target repo's `.security-layer/known-traps.md` updates · **Spec:** `specs/17-reporting-and-remediation.md`
· **Templates:** `templates/report.md`, `templates/finding.md`

## Procedure

### 1. Compute coverage (before writing a word)

From the ledger, not from memory: files inventoried / reviewed per depth / excluded
(with reasons); endpoints inventoried / reviewed / probed; environments exercised;
playbooks run vs skipped-with-reason. If coverage was partial, the report says so in
its first paragraph of scope. The coverage statement is the report's license.

### 2. Calibrate every finding

- **Independent verification first:** every Critical and High finding is
  re-verified by a fresh reviewer - not its finder, not its lane - who walks
  the code path against the finding's trace before it reaches the report. The
  verifier confirms the trace hop by hop, or the finding is corrected,
  downgraded, or refuted (a refutation moves it to blocked-attacks with the
  mechanism named). This is the verification reserve `specs/00` budgets for.
- Severity + confidence against `references/severity-and-confidence.md`. Critical
  requires Confirmed (dynamic reproduction) or Likely (complete code trace).
- Merge duplicates by **fingerprint** first (same root-cause key = one
  finding, all locations), then by prose shape, into one shape-level finding
  listing every location (a shape found in 12 controllers is one finding, not
  twelve).
- Suspected findings: complete the trace now, or downgrade to a follow-up.
- Every finding names its attack, reproduction/trace, fix shape, and regression
  check. Anything missing → back to the finding file, not a workaround in prose.

### 3. Assemble `report.md` (`templates/report.md`)

- Executive summary: worst three, in operator language (data, money, access).
- Scope and coverage (from step 1).
- Findings by severity (ties: exploit ease), rendered from finding files.
- Blocked attacks: the defenses proven during the engagement, with file:line -
  this is the completeness evidence and next engagement's starting map.
- Remediation roadmap: risk-reduction per effort, shapes over spots, interim
  mitigations marked interim, dependencies between fixes noted.
- Known-traps additions (next step, summarized here).
- Appendices: evidence index, tool output summary, test-data inventory (for
  cleanup).

### 4. Generate `findings/INDEX.md` (`templates/findings-index.md`)

The deliverable engineering agents pick up: severity-sorted table of every finding,
the remediation queue (severity first, then `Blocks:` dependencies), the shape
rollup (one helper fix resolving five findings beats five PRs - surface it), and
the follow-ups section. Derived from the finding files - nothing new is decided
here, only organized.

### 5. Enrich findings with ownership

For each finding, attach who last touched the affected code -
`git log --format='%an' --since='6 months ago' -- <finding's files>` -
recent committers recorded in the finding's front matter and the INDEX's
owner column. Findings route to people who know the code; the retest loop
and the roadmap both use it. Cheap, read-only, worth doing before handover.

### 6. Update the target repo's `.security-layer/known-traps.md`

Every confirmed finding adds its **shape** - one line for the shape, the rule new
code must follow, the check that proves it. Same PR as the eventual fix or when its
story is filed; never "later". The entry format is at the top of the skill's
`references/known-traps.md`; create the target file on first use. Never write to the
skill's own `references/known-traps.md` - it is the shipped seed list, and an install
or update replaces it. A shape that is fully generic can be suggested upstream in the
report's Known-traps additions section.

### 7. Deliver

- Notify per `notify_on_critical` if any Critical is open.
- Hand over: report path, **`findings/INDEX.md` as the work queue** (each finding
  file is a self-contained work order: impact, detailed spec, reproduction,
  suggested solution, acceptance test), cleanup list for test data, re-test
  protocol (each finding's regression check is the re-test).
- Resolution workflow for engineering agents: `prompts/phase-6-remediation.md`.

## Calibration traps (the honest-report checks)

- No finding padded to Critical by fear; none softened to protect feelings.
  The rubric decides.
- No speculation presented as fact; every confidence label earned.
- Blocked attacks are not findings; coverage gaps are not hidden.
- The report must be reproducible by a stranger: reproduction steps complete,
  evidence files present, secrets masked everywhere.

## Exit gate (engagement done)

- [ ] `report.md` complete and calibrated
- [ ] **Findings validated**: `node tools/validate-findings.cjs
      engagements/<slug>` passes (0 errors; warnings allowed) where Node is
      available - an invalid findings set is the `incomplete` terminal state,
      never a silent pass. Where Node is unavailable, the manual calibration
      checklist above governs; record the tool gap in the engagement log.
- [ ] Coverage statement computed from the ledger
- [ ] `findings/INDEX.md` generated - every finding, sorted, queued
- [ ] Every finding is a self-contained work order (reproduction, locations,
      suggested solution, acceptance test - per `templates/finding.md`)
- [ ] Target repo's `.security-layer/known-traps.md` updated for every confirmed finding
- [ ] Test-data cleanup list delivered
- [ ] Criticals notified
- [ ] Engagement log closed out with dates, final stats, and the terminal
      state (complete / incomplete + reason code)
