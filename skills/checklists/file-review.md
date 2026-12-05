# Checklist — file review (line by line)

Run for every first-party file at its assigned depth. The ledger row is updated when the
file is done; findings are written as they're found, not batched at the end.

## Before reading

- [ ] Ledger row exists; depth assigned (deep / standard / light)
- [ ] What this file *is*: entry point? trust boundary? business logic? utility? UI?
- [ ] Who can reach this code (from the attack-surface map)? Unauthenticated?
  Authenticated? Staff? Internal only?

## While reading, per line — what to ask

**Identity and permission**
- [ ] Does this line trust who the caller is? (`specs/03`)
- [ ] Does this line trust what the caller may touch? Every caller-supplied id reaches
  a scoped lookup (`specs/04`)
- [ ] Is any permission derived from a claim rather than a check (email domain,
  header, param)?

**Data in**
- [ ] Where did this value come from? Request (path/query/body/header/cookie)?
  Upstream service? Model output? File?
- [ ] Is it validated (type, shape, size, range) close to where it's used?
- [ ] Can it be empty, huge, unicode, an array-where-a-string-expected, a
  different type than the name says?

**Data out**
- [ ] Does this response/log/serialization include fields the weakest authorized
  caller shouldn't see (`specs/10`)?
- [ ] Does this error leak internals?

**Dangerous operations**
- [ ] Sinks: query building, command execution, template rendering, file paths,
  outbound URLs, deserialization, dynamic dispatch (`send`, `method()`,
  `constantize`, eval-family) — input reaching them (`specs/05`, `08`, `09`)
- [ ] Money/quantity math: who computes it (`specs/11`)?
- [ ] Crypto: randomness, comparisons, key/algorithm choices (`specs/13`)
- [ ] Outbound calls: what auth do they carry, where does the URL come from?

**Control flow**
- [ ] Error paths: what happens on failure — skip a check, leak data, half-write?
- [ ] Fallback/legacy branches: do they repeat the main path's checks (`specs/04`'s
  classic)?
- [ ] Check-then-act gaps: TOCTOU, double-submit, one-time values (`specs/11`)
- [ ] Time: expiry, ordering, replay assumptions

**State and side effects**
- [ ] What does this line change? Whose record? Does a *read* path write
  (`specs/04`)?
- [ ] Jobs/queues: what's enqueued, who consumes, with what authorization?
- [ ] External effects: email, webhook, charge, publish — guarded by whose consent?

**Secrets and config**
- [ ] Any literal that looks like a key/token/password (`specs/02`)?
- [ ] Any env-flag/conditional gating a security behavior — who sets it, in every
  environment?

## After reading

- [ ] Ledger row updated: status (`reviewed`), depth used, one-line notes
  (notable defenses or gaps)
- [ ] Findings written for anything that passed a sink unguarded
- [ ] If reclassified (e.g., utility → parses untrusted input): update depth and
  note why
- [ ] If excluded instead: record the reason (never "got tired")

## Depth expectations

- **Deep:** every box above asked of every line; suspicious constructs chased into
  their callees across files.
- **Standard:** every line read; full boxes for the dangerous-operation block;
  others on trigger.
- **Light:** read for sanity; boxes on trigger only.
