# 06 - API and route security

**OWASP:** A01:2021 Broken Access Control, A05:2021 Security Misconfiguration ·
**API Top 10:** API4:2023 Unrestricted Resource Consumption, API6:2023 Unrestricted
Access to Sensitive Business Flows, API8:2023, API9:2023 Improper Inventory ·
**ASVS:** V4, V13, V14 · **Playbook:** `playbooks/api-discovery-and-fuzzing.md`

The attacker's goal: find the route nobody hardened - the one added late, the one that
isn't in the docs, the one whose method doesn't match what it does.

## Route-level hygiene

For every endpoint (the ledger's endpoint table is the tracker):

- **Auth coverage is complete.** Auth filters/middleware run on every action; guards use
  `except:` (public ones), not `only:` (sensitive ones). An action added later and
  left off an `only:` list is unguarded - this shape recurs everywhere; see
  known-traps. Same for route groups: a new route mounted under a parent that forgot
  the auth middleware.
- **HTTP methods match behavior.** A GET that creates, updates, deletes, connects, or
  disconnects is a finding: cross-site requests (an `<img>` tag, a link) ride cookies
  with GET and skip CSRF guards that only check writes. Enumerate every GET in the
  surface and ask "does this change state?"
- **Method overrides:** if the framework accepts `_method`/`X-HTTP-Method-Override`,
  a plain form POST can become PUT/DELETE with no preflight - CORS is not a write
  guard (see `specs/07`).
- **Content handling:** request body validated by a schema at the boundary (typed,
  allowlisted fields, bounded sizes/depths); content-type enforced; charset sane.
- **Every input constrained:** pagination, sort fields, filter operators, include
  depth ( relations serialization), array sizes, string lengths. Unbounded input is
  cost amplification.
- **Idempotency where money repeats:** payment/refund/create endpoints either
  idempotent by key or safe against double-submit (see `specs/11`).

## Rate limiting and abuse

- An endpoint that creates, sends, or deletes in bulk, or that an agent can call, has
  an always-on per-user **and** per-IP limit - at the endpoint doing the work. A limit
  enforced only in a wrapper (proxy, BFF, MCP/tool boundary, admin UI) is a finding:
  the wrapper may add its own, never replace the endpoint's.
- Limits account for the proxy chain: keyed on the true client IP, not the first
  `X-Forwarded-For` entry (caller-spoofable) - see `specs/15` for proxy trust.
- Unauthenticated public ingest (webhooks, public forms, pixel endpoints) has both a
  per-caller and a global ceiling.
- **Unrestricted business flows:** signup, coupon, referral, resend, export - flows
  where automation turns a feature into an attack (SMS/email cost, inventory holds,
  vote stuffing).
- **`expensive-api-abuse`:** endpoints calling expensive or metered APIs (LLM,
  AI, paid third-party services) without per-caller abuse protection - one
  unauthenticated or cheap-authenticated call fans out into real spend; a quota
  belongs at the endpoint that spends, not only in a wrapper (see `specs/16` §
  cost amplification for the AI-specific rules).

## Webhooks

- Verify the provider's signature **over the raw body** before parsing or acting; check
  timestamp/replay windows where the provider offers them; verify the sender matches the
  account the event names (an HMAC proves the provider, not which merchant - check the
  topic/id against what's signed where it matters).
- A webhook that acts on whatever the body names (uninstalling, downgrading,
  disconnecting for a named account) without the signature check is a
  **Critical** - anyone can POST it.
- Idempotent processing (providers retry); secret rotation without a hard cutover gap.

## GraphQL (and other self-describing APIs)

- Field-level authorization (resolvers check, not just the top-level operation);
  introspection off in production unless intended; depth/complexity limits and
  pagination caps; error messages that don't leak schema or data; persisted queries if
  bandwidth is a concern; mutations get the same two-account treatment as REST
  (`specs/04`).
- Batching abuse: one request with N operations as an auth brute-force or rate-limit
  bypass.

## Realtime / RPC / queues

- WebSocket auth at connect *and* per-message (subscription to another tenant's channel
  is an IDOR - channels are identifiers); RPC methods behind the same authz as their
  HTTP equivalents; queue consumers verify the producer and scope (a message naming a
  user id the producer shouldn't control); reflection/debug services off in production
  (gRPC reflection, sidekiq-style web UIs).

## API inventory hygiene

- Old versions still mounted and still trusted (`/v1` beside `/v2`); endpoints that
  exist in code but aren't in docs (attackers enumerate by behavior, not docs - see
  the discovery playbook); internal-only routes accidentally public (admin panels,
  metrics, debug) - check what the ingress/proxy actually blocks, not comments.
- Health/metrics endpoints leak version, config, dependency state; fine for ops, not
  for the public internet.
- Error responses are uniform (no stack traces, no SQL, no internal hostnames) -
  the shape of errors is itself an interface (see `specs/10`).

## CORS and headers

- CORS: explicit origins, credentials only with an explicit origin (never `*` +
  credentials), preflight cached sanely, no reflected-arbitrary-origin patterns.
- Related security headers are `specs/15`'s job; CORS belongs to routes.

## Probes (dynamic)

`playbooks/api-discovery-and-fuzzing.md`: discovery (wordlists, OPTIONS, trailing
slash/case variants), type confusion (strings for ints, unicode, huge values),
operator/filter fuzzing, error differential, batch endpoints, 405/501 behavior. All
rate-limited per the rules of engagement.

## Severity defaults

- Webhook without signature verification: **Critical** (anyone can trigger it)
- Unauthenticated state-changing endpoint (not an intended public one): **Critical**
- Action left off auth coverage: **Critical-High** (depends what it does)
- GET that mutates authenticated state: **High**
- Missing rate limit on a bulk/agent-callable endpoint: **High**
- Missing pagination/limits on a heavy query: **Medium** (High if trivially triggered)
- Old API version with weaker auth still mounted: **High**
- Introspection/debug surface exposed: **Low-Medium**
