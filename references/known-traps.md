# Known traps

Vulnerability **shapes** (not instances) that have bitten somewhere before. Every
engagement checks new and reviewed code against every entry here — a shape found again
is a repeat finding, which is worse than a new one.

## Keeping this list

- **A confirmed finding adds its shape** — in the same PR as the fix, or when its
  story is filed if the fix comes later. Audits, pen tests, reviews, and incidents
  all count.
- **Name the shape, not the instance.** "Contacts controller skips CSRF" fixes one
  controller; "a cookie-authenticated write with no cross-site check" stops the next
  one.
- **Each entry names its check** — the request or test that proves the code complies.
- Entries are removed only when the shape can no longer be built (a lint rule, a
  type, a shared helper every route must pass through) — and the PR says which.
- Generic seed shapes below have **Found:** blank; fill the date/engagement when one
  bites. The list grows per organization and per engagement; it is never trimmed for
  tidiness.

## Entry format

```markdown
### <shape, one line>
**Rule:** <what code must do>
**Check:** <the request or test that proves it>
**Found:** <engagement / date — fill when it bites>
```

---

### A redirect target taken from request params
**Rule:** a `return_to`/`next`/`redirect` value is stored and read only as a
same-site path — a leading `/` not followed by `/` or `\`, no control or whitespace
characters — re-checked where it is read, not just where it is stored. A full URL
to another host only with a signature. Values interpolated into `<script>` contexts
are JSON-escaped and raw-marked safely.
**Check:** the login/redirect endpoint with `%2F%2Fexample.com`, `%5C%2Fexample.com`,
`%2F%09%2Fexample.com`, and `javascript:alert(1)` — each lands on-site.
**Found:**

### A security control behind an env flag no environment sets
**Rule:** a protection defaults **on**; an env flag can only turn it off; and the
flag's value is set in every environment's actual config (configmap/values), not only
in docs. Check every `ENV[`/`process.env` conditional around security code for who
sets it.
**Check:** grep for env-gated security code, then read each environment's deployed
config; every gate is explicitly set where the code runs.
**Found:** powr engagement 2026-12-04 (F-021 rack-attack rules off in prod only; F-022 Wix webhook signature/brand-check/consent flags set nowhere in-repo).

### A client IP taken from the first `X-Forwarded-For` entry
**Rule:** rate limits, bans, and allowlists key on the IP derived from the trusted
proxy chain (framework's remote-ip with trusted proxies configured, or the CDN's
real-IP header), never the first XFF entry — callers can forge it and proxies append
the truth after it.
**Check:** a request with `X-Forwarded-For: 203.0.113.9` is counted against the
real client IP, not 203.0.113.9.
**Found:**

### A cookie-authenticated write with no cross-site check
**Rule:** every state-changing request authenticated by a cookie rejects cross-site
requests (`Sec-Fetch-Site`/`Origin`) or uses a CSRF token — JSON endpoints
included, and method overrides included (a form POST with `_method=delete` becomes
DELETE with no preflight). CORS is not a write guard.
**Check:** the write with `Origin: https://evil.example` and
`Sec-Fetch-Site: cross-site` is refused; a plain form POST with `_method=delete`
is refused.
**Found:**

### A limit enforced only in a wrapper
**Rule:** a rate limit (or entitlement check) lives at the endpoint doing the work.
A wrapper (proxy, BFF, gateway, agent tool boundary, admin UI) may add its own —
never replace it.
**Check:** burst the endpoint directly, past its own limit, and expect 429.
**Found:**

### A consent flag supplied by the caller (or a model) treated as approval
**Rule:** a `confirmed`/`approved`/`consent` argument in a request — including one
a model fills in on an agent tool — is an accident guard, not the user's approval.
Consent for irreversible or outbound actions reaches the server from the user through
a path the caller can't just assert.
**Check:** the call with every confirmation parameter set as a caller/model would set
it does not act.
**Found:**

### A blocklist matching exact strings only
**Rule:** reserved-name and brand blocklists normalize and tokenize (hyphenated and
  glued forms included) and check brand plus claim words.
**Check:** a hyphenated and a glued form of a listed word are both refused.
**Found:**

### A connect, OAuth, or callback flow that trusts whoever finishes it
**Rule:** a callback acts only on state the signed-in owner started; refuses when
nobody is signed in; where no session can reach the callback, the authorize URL is
built only by an owner-checked server endpoint and its `state` is signed (app id +
user id, expiry, nonce), with the callback verifying the signer still owns the app and
consuming the nonce before any token exchange. A browser-built authorize URL is a bug.
**Check:** the callback with another account's state, a bare/garbage-suffixed state,
a reused state, or signed out, is refused and changes nothing.
**Found:**

### A staff or partner check that matches part of an email
**Rule:** staff/partner access comes from a role in the system's own data. Where an
email domain is used, the address must be verified and the whole domain compared
(`end_with?`), never a substring. Signup doesn't prove addresses; anyone can
register `x@partner.example.evil.tld`.
**Check:** `name@partner.example.evil.tld` is refused; the substring form grants
nothing.
**Found:**

### An action left off the controller's auth filter list
**Rule:** auth filters run on every action, with `except:` naming the public ones.
An `only:` list silently leaves later-added actions unguarded. Records loaded from
params are scoped to the signed-in caller.
**Check:** each action hit signed-out, and with another account's ids, is refused.
**Found:**

### A price or amount taken from the request
**Rule:** the server computes every price, total, discount, and tax from its own
data; a client value is at most checked against it.
**Check:** the same request with a lower price is refused or charged the real price.
**Found:** powr engagement 2026-12-04 (F-008/F-009/F-010) — Stripe charge amount, circular backend math for non-form apps, subscription create paths; a checkout tab even skipped the check.

### A webhook that doesn't verify the sender
**Rule:** every webhook verifies the provider's signature over the **raw body** before
reading it, and checks the event's account/topic against what the signature
authorizes. Processing is idempotent (providers retry).
**Check:** an unsigned or wrongly signed POST is refused and changes nothing; a
replayed signed POST takes effect once.
**Found:** powr engagement 2026-12-04 (F-007 Nuvemshop LGPD destructive + SQLi;
F-079 Wix billing webhooks — v1 unsigned, v2 behind an unset flag).

### An access check written as "missing OR allowed"
**Rule:** refuse unless the record exists **and** the caller may use it
(`record && user.may_use?(record)`). The inverted form
(`record.present? || user.may_access?`) skips the check for every record that exists.
**Check:** `grep -nE "present\? \|\|" around access calls` finds nothing; the action
with another account's id is refused on every branch.
**Found:**

### A GET that changes state
**Rule:** a request that creates, updates, deletes, connects, or disconnects is never
a GET — cross-site `<img>`/link tags ride cookies on GETs and skip CSRF write
guards.
**Check:** the route list shows no GET among state-changing actions.
**Found:**

### A find-or-create that grants access to whatever it finds
**Rule:** a lookup that ends in a grant (owner, member, collaborator) matches only
records the caller already has, or a key a verified provider issued; otherwise it
creates a new record. Guessable natural keys (name + URL + platform) don't qualify.
Before an account claims, attaches, or adopts a record, every user already holding
access is proven there too.
**Check:** as user B, submitting user A's natural key returns a **new** record with no
access grant to A's world.
**Found:**

### A read path that writes the viewer's context onto the record
**Rule:** a read or editor-load path writes to a record only for its owner, and only
with owner-owned values — never values from whoever happens to be viewing.
**Check:** a staff member and a collaborator open a record with a blank owner-scoped
field; the field stays blank.
**Found:**

### A payment marked paid on the processor's HTTP success or outer status
**Rule:** a payment is marked paid only when the processor's own record of the money
says so (every capture completed, the intent status read back from the processor).
Never a 2xx, an outer order status, or what the browser reports. No payment method
is exempt.
**Check:** a sandbox decline that still answers 2xx on the outer object leaves the
payment unpaid and no fulfillment runs.
**Found:** powr engagement 2026-12-04 (F-011 PayPal-standard buyer POST, F-012 Braintree presence, F-030 smart-buttons ACK + Appointments browser-confirm) — fixes were per-flow; these flows never got them.

### A check that a token is present, without verifying it
**Rule:** where a route requires a bearer token, identity comes from that token:
refuse unless it verifies. A presence-only check in front of a cookie fallback lets
any sibling origin ride the session with `Bearer x`.
**Check:** the session cookie plus `Authorization: Bearer x` answers 401 and never
reaches the handler.
**Found:**

### A legacy fallback that skips the main path's ownership check
**Rule:** scope the record to the caller once, before any branch. A fallback, legacy,
or "not found, try the old way" path never loads by raw param id on its own.
**Check:** the action with another account's id is refused on every branch,
including the fallback.
**Found:**

### An unauthenticated request treated as proof of inbox ownership
**Rule:** only a secret the inbox receives (verification/magic link) or a verified
identity provider sets `verified`/`confirmed` on an address. Opens, pixels, and
anything naming the address record delivery at most.
**Check:** the tracking pixel URL with an address leaves `verified` false.
**Found:**

### An existing account adopted on proof of email without cutting its old access
**Rule:** when a proof of email lands on an existing, never-verified account, every
prior way in is cut first (password reset, sessions, API tokens, app grants)
before the new owner is signed in.
**Check:** pre-register an address on a legacy form; sign in via a magic link
elsewhere; the pre-registrant's session and password no longer work.
**Found:** powr engagement 2026-12-04 (F-015) — the lock-out fix existed for one
handoff door; legacy Google sign-in and platform verification emails never got it.

---

### `eval` on content stored as data
**Rule:** tenant-stored strings (campaign fields, tags, action strings) never
reach `eval`/`system`/string-built Ruby; compute with coercion
(`value.to_i.days`) or dispatch on fixed symbols.
**Check:** grep `eval(` over stored-content paths; a campaign field containing
Ruby runs no code.
**Found:** powr engagement 2026-12-04 (F-001, F-002) — campaign `delayCount`
eval'd in cron; `PendingEvent.action` eval'd via emailed links.

### A provider secret posted to a caller-named URL
**Rule:** an OAuth/callback flow never takes the token-exchange URL from the
request — the provider's endpoint is fixed or derived from signed state.
**Check:** the callback with an attacker-host URL completes without the secret
leaving for that host.
**Found:** powr engagement 2026-12-04 (F-004 ePages, F-024 Weebly) — client
secrets POSTed to `params[:access_token_url]`/`params[:callback_url]`.

### An OAuth callback that signs in an id from the URL
**Rule:** an OAuth/callback flow resolves the account from the verified provider
identity (token exchange), never a `user_id`/email request param.
**Check:** the flow with another user's `user_id` appended signs in the
attacker's own account.
**Found:** powr engagement 2026-12-04 (F-005 BigCartel) — with a provider
overwrite before the gate so any victim id worked.

### Identity resolved from a request header
**Rule:** a sign-in never resolves its account from `Referer`/`Origin` or any
caller-controlled header.
**Check:** the route with a foreign store's `Referer` refuses to sign in.
**Found:** powr engagement 2026-12-04 (F-006 Nuvemshop `manage`).

### Notes/labels stored as HTML and rendered raw
**Rule:** merchant/consumer-supplied text stored for staff or merchant views is
data — the view escapes it and constructs any links itself; `html_safe` on
stored content is a stored-XSS in the reader's session.
**Check:** a label/note containing an `<img onerror>` renders as inert text.
**Found:** powr engagement 2026-12-04 (F-016 dephish labels on the staff page;
F-034 family on merchant-facing surfaces).

### An auth filter defined with an empty body
**Rule:** a controller's guard methods have the guard's body — an empty
`def requires_valid_user` silently unguards every action relying on it.
**Check:** each action hit signed-out is refused; grep for empty guard defs.
**Found:** powr engagement 2026-12-04 (F-026 affiliate_infos).

### An authentication path whose only proof is public data
**Rule:** a sign-in requires a secret the attacker can't derive (a token the
integration holds, an HMAC over the payload, a platform signature). Public
attributes (email, site URL, username) may locate the user — never
authenticate them.
**Check:** the flow with correct public data but no/invalid token is refused.
**Found:** powr engagement 2026-12-04 (F-078 WordPress "seamless sign-in").
