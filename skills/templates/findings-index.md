# Findings index template - `findings/INDEX.md`

The engagement's deliverable list: every finding, organized for pickup by an
engineering agent. Phase 5 generates the first complete version; remediation (phase
6) keeps it current. It is always **derived from the finding files** - never edited
ahead of them, never out of sync.

```markdown
# Findings - <target> (<slug>)

<report date> · **<N> open** (<c> Critical, <h> High, <m> Medium, <l> Low) ·
<fixed> verified · <fr> false-positive/accepted

Each finding file is a self-contained work order: impact, detailed spec, steps to
reproduce, suggested solution, acceptance test. Resolution workflow:
`prompts/phase-6-remediation.md`.

| ID | Sev | Conf | Title | Spec | Status | Primary location | Owner (committers) |
|----|-----|------|-------|------|--------|------------------|--------------------|
| F-001 | Critical | Confirmed | Contact import reads any tenant's rows | specs/04 § object level | verified | app/services/import.rb:41 | jane, kimo |
| F-002 | High | Likely | Sort param concatenated into SQL | specs/05 § SQL | open | apps/api/routes/items.ts:88 | |
| F-007 | High | Likely | …shares F-002's shape | specs/05 § SQL | open | apps/api/routes/users.ts:120 | |

<Rows sorted: severity desc, then exploit ease, then id. Every finding appears -
including Info/follow-ups, in their own trailing section if preferred.>

## Remediation queue

<Pickup order for resolving agents: severity first, then `Blocks:` dependencies,
then exploit ease. Phase 6 drives this; re-order as fixes land.>

1. **F-001** (Critical) - verified; re-check after F-004 lands
2. **F-002** (High) - blocks F-007, F-019 (same shape; one fix, see rollup) →
   `findings/F-002.md`
3. …

## Shape rollup

<One line per shared shape - fix-the-shape-first decisions.>

- F-002, F-007, F-019 share "raw id reaches an unscoped lookup" - fix the scoped
  lookup helper, all three resolve together.
- F-003, F-011 share "webhook acts before signature check" - base-class fix.

## Follow-ups (not current findings)

<Speculations and hygiene notes, clearly not exploitable today - kept so they
aren't rediscovered as "new" next engagement.>
```

## Rules

- **IDs are never reused.** A reopened finding keeps its id; a regression of a
  fixed shape is a new finding that references the old one.
- **Merge by fingerprint first, then shape.** Two findings sharing a root-cause
  fingerprint are one finding with all locations - regardless of which lane
  found them or how the prose is phrased. The shape rollup groups fingerprints.
- **Status words match the finding files exactly** - the index is a view, not a
  second source of truth. If they disagree, the finding file wins; fix the index.
- **Every open finding must be in the queue** (or explicitly deferred with a reason
  in the finding file).
- The shape rollup is the cheap win: one helper fix resolving five findings beats
  five PRs - surface it before agents fan out.
