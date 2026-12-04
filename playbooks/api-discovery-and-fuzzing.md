# Playbook — API discovery and fuzzing

**Spec:** `specs/06` (+ feeds `04`, `05`) · **Requires:** authorized environment ·
**Rate-limited** per rules of engagement.

## Discovery — find what the docs forgot

1. **Route listing from the framework first** (`rails routes`, OpenAPI specs, route
   dumps — stack-guides). Cross-check the file tree for routes defined outside
   convention.
2. **Wordlist probing on the base URL** for common surfaces the recon may have
   missed (admin panels, debug routes, old API versions, job UIs, metrics):

```
admin/ api/ debug/ metrics/ healthz/ sidekiq/ graphiql/ docs/ swagger/
api/v1/ api/v2/ internal/ staging/ .env actuator/ _debug/ trace/
```

3. **Behavioral discovery:** OPTIONS requests (allowed methods), trailing-slash and
   case variants on known routes (frameworks differ — a duplicate route under
   `/Route/` can dodge middleware), 405 vs 404 vs 501 differences.
4. **Parameter discovery:** on priority endpoints, probe for parameters the client
   sends optionally (`debug`, `verbose`, `admin`, `internal`, `test`,
   `include[]`, `fields`, `sort`, `page[size]`, `per_page`, `filter[...]`,
   `dry_run`, `preview`, `force`). Undocumented switches that change behavior are
   classic forgotten surface.
5. **Version games:** known route under every plausible version prefix; old versions
   with weaker auth are the point.

`ffuf`/`feroxbuster` recipes (optional tools): `tools/toolchain.md`. Manual probing
is fine — the point is coverage of the guesses above, not wordlist volume.

## Fuzzing — bounded and targeted

Fuzz *typed* positions on priority endpoints, one field at a time, baseline-compared:

```
Type confusion:   strings where ints, ints where ids, arrays where scalars,
                  objects where strings ({"$gt": ""} for doc stores)
Sizes:            10x, 100x the normal length; deep nesting; big arrays
Unicode:          nulls, combining marks, RTL, emoji, homoglyphs
Boundaries:      0, -1, MAX_INT, MAX_INT+1, floats for ints, negative prices
Duplicates:      repeated keys in JSON bodies (last-wins vs first-wins vs crash)
Unknown fields:   mass-assignment probes (see two-account playbook)
```

**Error differential is the signal:** identical errors for every malformed input is
good (uniform handling); a stack trace, a SQL fragment, or a 500 where a 4xx
belongs is a finding (`specs/05`/`specs/10`).

## GraphQL (if present)

```
Introspection query (off in prod? note)
Depth/complexity: deeply nested query; wide aliasing (batch of 50)
Error shape: does it leak schema/data?
Mutations: run the two-account matrix on each (specs/04)
Persisted query bypass: send raw queries if only persisted are intended
```

## Bulk/batch endpoints

Batch variants of create/update (`items[]`, arrays of objects): missing per-item
validation, per-item authz (batch with A's and B's ids mixed — the classic), size
limits (1000-item batch), partial-failure semantics (did B's failures roll back A's
successes or vice versa?).

## Discipline

- ≤ 2 req/s per endpoint, pausing on 429/5xx to check health
- Every 500 is triaged immediately (may be a crash bug — reproduce once, record)
- Findings only for named attacks; "server returned 500 for 10MB body" is a finding
  (DoS-class) when unauthenticated and reproducible, a note otherwise

## Evidence

Per discovered surface: the request + response. Per fuzz hit: baseline vs payload
responses. Wordlist tool output (if used) to `tool-output/`, summarized in the
ledger's endpoint table (new rows for discovered endpoints — they get the full
endpoint-review checklist too).
