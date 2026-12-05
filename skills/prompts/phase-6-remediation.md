---
name: security-layer-phase-6-remediation
description: Phase 6 of a Security Layer Skills engagement - an engineering agent resolves findings from the findings index. Each finding file is a self-contained work order (reproduce, implement the suggested solution, verify with the acceptance test, update status). Load when asked to fix, resolve, or remediate security findings from an engagement.
---

# Phase 6 - Remediation (engineering agent)

**Input:** `engagements/<slug>/findings/` (INDEX.md + finding files) · **Output:**
fixed code, regression checks, updated findings and index · **You are:** the
engineering agent resolving findings.

Each finding file is written to be sufficient on its own: impact, the exact flaw
with its code path, steps to reproduce, a suggested solution, and an acceptance
test. Work the file, not a conversation with whoever found it.

## Pickup order

From `findings/INDEX.md`'s **remediation queue**: severity first, then `Blocks:`
dependencies, then exploit ease. Consult the **shape rollup** before fanning out -
when several findings share a root cause, one fix (helper, base class, shared
guard) resolves them together; fix the shape, update every finding file it
resolves.

One finding at a time. Verified before the next.

## Per-finding loop

1. **Read the finding file fully.** If something needed to act is genuinely
   missing (no reproduction, no location, ambiguous fix), fix the finding file
   first - a work order that can't be executed is a bug in the report; record it.

2. **Reproduce before fixing.**
   - **Check git history first:** has a fix already landed on the finding's
     files since the engagement date? (`git log --oneline <engagement-date>..HEAD
     -- <files>`.) If a plausible fix is there, verify it against this
     finding's proof observation - if it holds, the retest outcome is `fixed`
     with the commit named, and no code is needed. Don't re-fix what's fixed.
   - Dynamic findings: run the reproduction steps against the same environment the
     finder used (or record why static verification is used instead - e.g., the
     environment is gone).
   - Static (Likely) findings: walk the code path and confirm the trace as
     written.
   You must see the flaw before you fix it. A fix for a flaw you never observed
   is a guess.

3. **Implement the suggested solution** - or a better one, recording the
   deviation and why in the finding file's Resolution note. Follow the target
   repo's own conventions (its patterns, its test framework, its review rules);
   this phase is normal development inside the target, just driven by a work
   order.

4. **Verify with the acceptance test - then record the retest outcome.** Re-run
   the reproduction steps: the proof observation must flip to the fixed
   behavior. Where the repo takes tests, add the regression check the finding
   names - asserting the defense (the attack is refused), never the
   implementation. Run the repo's suite for what you touched. Then update the
   finding's **Retest** field with the outcome and date:
   - `fixed` - the acceptance test passes; status → `verified`
   - `still-reproducible` - the proof observation persists; status stays
     `fix-ready`, record what was observed on re-run, iterate (the fix
     didn't land or missed a branch)
   - `cannot-confirm` - the retest couldn't run (environment gone, data
     changed); record why; status stays `fix-ready` with the blocker noted
   Original evidence and the original reproduction are **never replaced** -
   each retest appends (date, outcome, observation). A finding may cycle
   `still-reproducible → fix → fixed`; the history is the point.

5. **Known trap.** The shape's entry in `.security-layer/known-traps.md` (in the
   target repo, beside the code) must exist and match the fix - it lands in the same
   PR as the fix. This
   is what stops the shape from being rebuilt.

6. **Re-check related findings** the verification section names - fixes interact,
   and one finding's fix can break another's defense.

## Rules

- **Don't widen scope.** Fix the named flaw; adjacent improvements are separate
  PRs. A shared shape across findings is one fix and one PR, updating every
  finding file it resolves.
- **Don't weaken other defenses** to make an acceptance test pass. If the test
  can only pass by loosening something else, stop and record the conflict in the
  finding file.
- **The acceptance test is the definition of resolved** - not "the code looks
  right", not "the tests are green".
- If the finding proves **false on reproduction**: mark `false-positive` with the
  evidence and tell the index. Refuting cleanly is valuable; deleting is not.
- If the fix is **too large for now**: implement the interim mitigation the finding
  names (marked interim), status stays `fix-ready` with the follow-up noted -
  don't call an interim `verified`.
- **Commit per finding (or per shape)**, message referencing the id:
  `fix(F-012): scope contact lookup to signed-in user`.

## Exit gate (per finding)

- [ ] Flaw reproduced (or statically confirmed) before fixing
- [ ] Suggested solution implemented - or deviation recorded
- [ ] Acceptance test passes; regression check added where the repo takes tests
- [ ] Retest field updated: fixed / still-reproducible (iterate) / cannot-confirm
      (blocker noted) - original evidence never replaced, retests append
- [ ] Finding file: status + Resolution note; INDEX row updated
- [ ] Known-trap entry exists in `.security-layer/known-traps.md` and matches the fix
- [ ] One commit referencing the finding id

## Exit gate (engagement)

- [ ] Queue empty or every remaining finding deferred with a recorded reason
- [ ] INDEX matches finding files
- [ ] Deferred findings have owners/dates
