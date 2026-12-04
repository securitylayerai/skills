# 10 — Data exposure and privacy

**OWASP:** A01:2021 (in part), A02:2021 Cryptographic Failures (in part) ·
**API Top 10:** API3:2023 Broken Object Property Level, API7:2023 Security
Misconfiguration · **ASVS:** V8, V7, V5 · **WSTG:** INFO, ERR

The attacker's goal: get data they shouldn't see — from the response itself, from an
error, from a log, from a cache, from a URL, from anywhere data escapes its intended
audience.

## Over-fetching (too much in the response)

- `SELECT *` / whole-model serialization where a narrow view was intended; wide DTOs
  with no field-level filtering; `.optional()` debug/admin fields that leak
  unconditionally.
- Server-only fields reachable by low-privilege callers: `bot_score`,
  `internal_notes`, payment/customer ids, flags (`verified`, `is_staff`),
  soft-delete markers, other users' ids (cardinality/relationship leaks).
- Enumerate responses per role: signed-out, ordinary user, staff, service token.
  Diff them — anything a low-privilege caller sees that they shouldn't is a finding.
- Nested/include serialization (`?include=` styles) widening the graph beyond what the
  caller may read (`specs/04` overlap — the include is an identifier too).

## Errors as an interface

- Stack traces, SQL fragments, internal hostnames, framework versions, file paths in
  responses — on 4xx, 5xx, and validation failures.
- Differential error messages: "email taken by user 4234", "you don't have access to
  site X" vs "no such site" (existence oracles for tenancy).
- Validation errors that echo the internal structure (expected shape, column names).

## Logging and telemetry

- PII/secrets in logs: full request bodies, authorization headers, tokens, passwords
  (login/reset logs), card data, cookies. Logs outlive the database and are readable
  by wider audiences.
- Log injection (forged lines hiding attacks — `specs/05` overlap).
- Analytics events carrying PII where a hash would do; email addresses as user
  identifiers in URLs.

## URLs, caches, referrers

- Tokens, PII, or identifiers in query strings (leak via referrer, browser history,
  proxy logs, analytics): reset/magic links, unsubscribe ids, export URLs.
- Cache keys: shared cache keyed without tenant (tenant A's cached response served to
  B); cache poisoning via user-controlled keys/headers.
- Email tracking: pixels that prove inbox opens must not set security-relevant
  `verified` flags (`specs/03` overlap) — an unauthenticated pixel naming an address
  is an ownership-proof bypass.

## Privacy and data lifecycle

- PII stored/sent where it needn't be (minimization): analytics, third parties,
  LLM prompts (`specs/16`), session storage.
- Marketing mail requires recorded consent — a path that adds contacts without consent
  source and a send that includes them is a privacy bug, not just a UX one.
- Exports/CSVs (sensitive data + access control + formula injection — `specs/05`),
  backups, data retention after deletion ("soft deleted" forever is still there).
- Cross-tenant existence leaks: counts, group-bys, autocomplete suggestions, timing
  (`specs/04` overlap — the read-only sibling).

## How to review (static)

1. For each endpoint in the ledger: list the response fields, and for each field ask
   "may the weakest authorized caller see this?" Diff by role.
2. Grep serializers/schemas for the wide patterns; check the query layer for `SELECT *`
   equivalents and missing column lists.
3. Read the error handling path: what does a 500 return? A validation failure? A
   missing-record lookup (404 vs 403 differential — 403 confirms existence)?
4. Grep log statements for bodies/headers/tokens; read the analytics event contracts
   for PII.
5. Check cache keys for tenant scoping; check URLs set by the app for tokens/PII.

## Probes (dynamic)

- Same endpoint, three roles; diff the JSON.
- Malformed inputs; nonexistent vs unauthorized ids (differential).
- Inspect logs (if accessible in the environment) after authenticated requests for
  tokens/bodies.
- Check analytics/debug payloads the frontend emits for PII.

## Evidence to capture

The three response diffs, the error response with internals visible, the log line
carrying the secret (masked), the cache hit serving the wrong tenant.

## Severity defaults

- Sensitive PII/secrets in responses to wrong-role callers: **High** (Critical if
  unauthenticated or cross-tenant)
- Stack traces/SQL in production errors: **Medium**
- Secrets/tokens in logs: **High**
- PII in URLs: **Medium**
- Cross-tenant existence/count leaks: **Medium**
- Missing consent enforcement on marketing sends: **Medium–High** (regulatory context
  may raise it)
