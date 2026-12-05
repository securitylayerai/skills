# Report template - `report.md`

```markdown
# Security review - <target name>

- **Engagement:** <slug> · **Dates:** <start-end> · **Operator:** <who>
- **Mode:** full | surface-scan | targeted
- **Report date:** <date> · **Re-test of:** <previous engagement, if any>

## Executive summary

<Three to six sentences for an operator. What an attacker could do today, in order of
pain: data exposed, money at risk, access gained. The worst three findings, each one
line. No jargon, no CVE numbers, no file names. End with the single most important
next action.>

## Scope and coverage

<First paragraph: what was covered and - equally important - what wasn't.>

- **Code:** <N> first-party files inventoried; <n1> reviewed at deep, <n2> at
  standard, <n3> at light depth; <n4> excluded (reasons in ledger § Exclusions);
  <pending> pending
- **Endpoints:** <M> surfaces inventoried; <m> reviewed (auth + authorization
  named per endpoint); <p> probed dynamically
- **Dynamic:** environments exercised (<local/staging/prod, level>); playbooks run
  (<list>); skipped with reason (<list>)
- **Supply chain:** <manifests scanned, images scanned, CI files read>
- **Out of scope:** <named exclusions and why>

Ledger: `ledger.md` - every file and endpoint, its depth, status, and notes.

## Findings

<Sorted by severity, ties by exploit ease. Render each finding file inline
(templates/finding.md), or link with a one-line summary table up front:>

| ID | Severity | Confidence | Title | Status |
|----|----------|------------|-------|--------|
| F-001 | Critical | Confirmed | … | open |

### F-001 - <title> (Critical, Confirmed)
<full finding>

<… one section per finding …>

## Blocked attacks

<Attacks tried and cleanly defended, with the mechanism and file:line. This is the
completeness evidence and the map for future engagements.>

| Attack class | Where tried | Defense (mechanism, file:line) |
|---|---|---|

## Follow-ups (not findings)

<Speculations needing future code to matter, theoretical notes, coverage gaps,
upgrade-hygiene observations. Clearly labeled as not-currently-exploitable.>

## Remediation roadmap

<Ordered by risk reduction per effort; shapes over spots; interim mitigations
marked; dependencies between fixes noted; owner column if known.>

| # | Finding(s) | Fix shape | Effort | Priority |
|---|-----------|-----------|--------|----------|

## Known-traps additions

<The shapes this engagement added to the target repo's .security-layer/known-traps.md,
one line each. Mark any fully generic shape as a candidate for the skill's seed list.>

## Appendices

- **Evidence index:** `evidence/F-NNN/…` (secrets masked)
- **Tool output:** `tool-output/…` (raw scanner logs)
- **Test data inventory:** <prefixed records created, for cleanup>
- **Re-test protocol:** each finding's regression check, runnable as a targeted
  re-engagement
```

## Writing rules

- The executive summary is written for someone who can authorize fixes, not someone
  who can read code.
- Coverage is computed from the ledger and can be checked against it. Never asserted.
- Findings keep their severity from calibration; the report doesn't editorialize.
- The blocked-attacks section is as long as it needs to be - it's the proof of work.
- No unmasked secrets anywhere in the report. Double-check reproduction sections.
