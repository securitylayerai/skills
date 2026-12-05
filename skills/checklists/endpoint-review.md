# Checklist — endpoint review (per route / handler / action / worker entry)

One row per endpoint in the ledger's endpoint table; this checklist fills the row. Run
after the file review of the handler, or as the file review when the handler is small.

## Identify

- [ ] Method + full path (and any alias: trailing slash, case, method override
  acceptance)
- [ ] Auth mechanism(s) accepted here (cookie, bearer, JWT, platform token, service
  token, webhook signature, none)
- [ ] Authorization check: what proves the caller may act? Name it — "auth
  middleware" is not an answer (`specs/04`)
- [ ] Caller-supplied identifiers (path, query, body, header): list every one
- [ ] **Input fields — every one dispositioned** (`templates/coverage-ledger.md` §
  Input inventory): each field ends `traced-to-sink`, `tested-safe`, or
  `eliminated` (with citation). An input used in three places is three traces;
  a safe path never clears the other paths; no input is silently dropped
- [ ] Input validation: schema/allowlist, sizes, types, pagination, sort fields
- [ ] Side effects: what this changes (whose records), what it sends (email,
  webhook, charge, publish)
- [ ] Outbound calls triggered (HTTP, LLM, queue) and their auth
- [ ] Rate limit at this endpoint (not a wrapper) — present? keyed how? (`specs/06`)
- [ ] Idempotency for money/repeat-sensitive actions (`specs/11`)
- [ ] Error responses: uniform, no internals (`specs/10`)

## Attack matrix — run per endpoint

| Probe | Expected if defended |
|---|---|
| Signed-out request | 401/redirect, not 200, not 500 |
| Attacker account (B) with victim (A) identifier in every position (path, query, body, header) | 404/403; never A's data |
| Same-tenant member/collaborator with A's ids | per-tenant policy enforced, not blanket access |
| Staff/admin flags from a non-admin | ignored unless granted |
| Mass-assignment extras (`role`, `owner_id`, `price`, `verified`, `tenant_id`) | rejected or ignored |
| Method override (`_method`, `X-HTTP-Method-Override`) on a write | same guards apply |
| Malformed input (wrong type, huge, unicode, arrays) | 4xx, no leak, no crash |
| Nonexistent id vs unauthorized id | no existence oracle in the difference |
| Duplicate/concurrent submit (where money/state) | one effect |
| Cross-site write (`Origin`/`Sec-Fetch-Site` foreign) on cookie-auth writes | refused (`specs/07`) |
| Replay of webhook (same signature, twice) | idempotent, once counted |

(Static review can fill these from code reading; dynamic probes are phase 3, per
`playbooks/two-account-authz.md` and friends.)

## Special endpoint types

- **Webhook:** signature over raw body verified before parse; sender-account match;
  replay idempotent (`specs/06`)
- **Upload:** type/size/collision handling; storage path; serving route + access
  control + headers (`specs/08`)
- **Payment/money:** server-side amounts; authoritative status from processor;
  idempotency (`specs/11`)
- **Search/aggregate/list:** tenant scope in the query, not the caller's promise;
  pagination caps (`specs/04`, `specs/06`)
- **Export:** field allowlist; sensitive-data access control; formula defanging
  (`specs/05`, `specs/10`)
- **AI-backed:** prompt inputs, tool authorization, consent, budgets (`specs/16`)
- **Admin/staff:** who detects staff (role, not email substring); IP allowlists
  spoofable (`specs/15`)
- **Debug/internal:** off in prod or auth'd + network-restricted (`specs/15`)

## Record in the ledger

- [ ] Endpoint row: auth, authz (named check), tenant ids, side effects, outbound,
  rate limit — filled
- [ ] Status: reviewed; findings referenced by id
- [ ] Priority notes for dynamic phase (worth probing? which playbook?)
