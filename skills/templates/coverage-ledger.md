# Coverage ledger template - `ledger.md`

The engagement's memory and the coverage statement's source. Every number in the report
is computed from this file. Keep it current after every batch; it must survive a
handoff to a fresh reviewer.

```markdown
# Coverage ledger - <slug>

## Engagement log (append-only)

| When | Phase | What happened / next action |
|------|-------|------------------------------|
| 2026-12-04 10:00 | 1 | Recon complete; priorities set; phase 2 starts at apps/api/routes/ |
| 2026-12-04 12:30 | 2 | 40 files deep-reviewed (findings F-001-F-004); stopping; resume: packages/auth/ |
| 2026-12-05 09:00 | 3 | Local env up; accounts redteam-a / redteam-b created; two-account playbook started |

**Rules of engagement notes:** <deviations, authorizations, sign-offs, incident
notifications - with dates and who approved>

## Coverage stats (recompute when updating)

| | Count |
|---|---|
| Files inventoried | |
| reviewed - deep | |
| reviewed - standard | |
| reviewed - light | |
| excluded (reasons below) | |
| pending | |
| Endpoints inventoried | |
| Endpoints reviewed (auth+authz named) | |
| Endpoints dynamically probed | |
| Findings open / fixed / follow-ups | |

## File inventory - <app 1>

<One section per app / first-party root. Rows per file. Depth per specs/00 rubric.
Statuses: pending | in-progress | reviewed | excluded.>

| Path | Class | Depth | Status | Notes / findings |
|------|-------|-------|--------|-----------------|
| apps/api/routes/widgets.ts | route | deep | reviewed | F-002 (IDOR on update); CSRF token verified |
| apps/api/lib/validate.ts | util | standard | reviewed | schema guards all writes; solid |
| apps/web/src/Button.tsx | ui | light | reviewed | pure presentational |

<… every file …>

## File inventory - <app 2 / package>

<same table>

## Endpoint inventory

| App | Method + path | Auth | Authorization (named check) | Tenant IDs | Side effects | Outbound | Rate limit | Status | Findings |
|-----|---------------|------|------------------------------|-----------|--------------|----------|------------|--------|----------|
| api | POST /api/widgets | cookie session | scoped lookup: user.widgets.where(id) in handler | widgetId | creates row | - | 60/min per user | reviewed, probed | F-002 |
| api | POST /hooks/pay | webhook HMAC | signature over raw body (Hooks#verify) | - | marks paid | payment api | none | reviewed | F-005 |

<Auth column: mechanism(s). Authorization column: the named check or "auth
middleware only" (= finding candidate per specs/04). Statuses: mapped | reviewed |
probed | n/a.>

## Input inventory (dispositions - no silent drops)

<One row per caller-supplied input field on every reviewed endpoint: every
input ends the review with an explicit disposition. Candidates are hypotheses
until dispositioned.>

| App | Endpoint | Input (param/body/header/cookie) | Disposition | Evidence / finding |
|-----|----------|-----------------------------------|------------|-------------------|
| api | POST /api/widgets | widget.name (body) | traced-to-sink (rendered escaped) | defense-catalog: output sanitizer |
| api | POST /api/widgets | widget.sort (query) | traced-to-sink (allowlist) | endpoint row #12 |
| api | GET /api/orders | order.id (path) | eliminated (scoped lookup) | F-004 spec |
| web | POST /hooks/pay | body (webhook) | traced-to-sink (F-007) | F-007 |

Dispositions: `traced-to-sink` (followed to its sink, verdict recorded) ·
`tested-safe` (defense verified, catalog citation) · `eliminated` (citation:
defense file:line, type constraint, or non-attacker origin - no citation, no
elimination). An input used in three places is three traces; a safe path never
clears the other paths.

## Exclusions

| Path / pattern | Reason |
|----------------|--------|
| node_modules/ | vendored dependencies (supply chain covers them, phase 4) |
| **/*.min.js | minified build output |
| apps/web/src/generated/ | codegen output; generator reviewed instead |

<Every exclusion has a reason. Generated code whose generator takes untrusted input
gets the generator reviewed instead - note it here.>

## Re-classifications

| Path | Was | Now | Why |
|------|-----|-----|-----|
| packages/core/parse.ts | light | deep | parses webhook payloads |

## Blocked attacks (collected during probes)

| Attack | Endpoint | Defense observed |
|-------|----------|------------------|
| B→A id swap on GET /api/orders/:id | GET /api/orders/:id | 404, scoped query (file:line) |
```

## Rules

- **Every file gets a row before it's read** (phase 1 seeds this), and its status
  changes only when the read actually happened.
- **Notes are one line.** Findings get files; defenses get a phrase; essays get
  deleted.
- The engagement log is append-only. Resuming = read the last log line + next pending
  row.
- The stats block is recomputed whenever the report needs it - not estimated.
- If a whole directory shifts depth, add it to Re-classifications, don't rewrite
  history.
