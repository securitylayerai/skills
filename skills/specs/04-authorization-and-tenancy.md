# 04 - Authorization and tenancy

**OWASP:** A01:2021 Broken Access Control · **API Top 10:** API1:2023 BOLA,
API5:2023 BFLA, API3:2023 (property level) · **ASVS:** V4 · **WSTG:** AUTHZ ·
**Playbook:** `playbooks/two-account-authz.md`

The master rule of this entire suite: **authentication is not authorization.** A signed-in
caller proves who they are. It says nothing about what they may touch. Every route with a
caller-supplied identifier - URL param, query, body field, header - must prove the
authenticated caller owns or may access that identifier, at the layer that touches the
data. Middleware proves identity; the query proves ownership.

This is the highest-yield spec in the suite. In multi-tenant systems, most real breaches
live here.

## The five levels to check

### 1. Object level (IDOR - broken object-level authorization)
Caller-supplied identifier → storage. There must be a step that scopes the lookup to the
caller (a join-table check, a scoped query, an ownership filter). Watch for:

- `Model.find(params[:id])` / `getById(id)` / `findById(req.params.id)` - unscoped
- Ownership checked in one branch but not the fallback/legacy/"try the old way" path
- Scoping by a caller-supplied tenant id itself (`?siteId=` trusted because "the client
  sends its own"): the tenant id must be resolved from the verified identity, or the
  ownership check must compare the caller's *proven* relation to it
- Caching keyed by the raw identifier (cache poisoning across tenants)
- Counters/exists checks instead of scoped loads ("any row with this id" vs "the
  caller's row with this id")

**Payload:** as user A, request user B's identifier in every position it appears: path,
query, body, header (custom `X-User-Id`-style headers are a gift).

### 2. Function level (privilege escalation)
Who may invoke this action? Admin/staff-only logic reachable by ordinary users:

- Guards written as `if user.is_staff?` in one place while the route is reachable
  another way
- **A staff or partner check that matches part of an email** (`include?("@company.com")`)
  - anyone can register `x@company.com.evil.tld`. Grant staff from roles in your own
  data; if a domain is used, verified address + whole-domain comparison (`end_with?`).
- Admin flags accepted from the request (`?debug=`, `?admin=`, `role` in body) by
  non-admin callers - ignored unless explicitly granted
- Internal/system actions exposed on user-facing routes

### 3. Property level (mass assignment + over-exposure)
- **Mass assignment:** request body spread into a write without a field allowlist
  (`.update(params)`, `Object.assign(record, body)`, serializer with no field filter).
  Try adding `role`, `isAdmin`, `user_id`, `owner_id`, `price`, `tenant_id`,
  `verified`, and permission columns.
- **Over-exposure:** response includes fields the caller shouldn't see (`SELECT *`,
  wide serializers, `debug`/internal columns in public responses). See `specs/10`.

### 4. Tenant isolation in shared data
Even with per-object checks right:

- Aggregate queries (counts, group-bys, "does this exist?") running over the whole
  table when the caller should only see their slice - cardinality and counts leak
  cross-tenant information
- Search endpoints matching across tenants; autocomplete; suggestions
- Uniqueness errors that name another tenant's row ("already used by user 4234")
- Reporting/export endpoints pulling by date range with no tenant filter
- Keys derived from user input used across tenants (KV/blob paths: `user/{id}/data`
  where id is caller-supplied)

### 5. Flows that grant or transfer access
The subtle ones - where authorization is correct at the object level but the *flow*
creates the wrong relationship:

- **Find-or-create that grants access to whatever it finds:** a lookup ending in a grant
  (owner, member, collaborator) must match only records the caller already has, or a key
  a verified provider issued; otherwise it creates a new record. Guessable natural keys
  (name + URL + platform) let a stranger become an owner of someone else's thing.
- **Claiming a record someone else made:** creating a record that carries a victim's
  key (instance id, label it matches on) files it under the victim - the key is stored
  only from a signed flow or a caller proven on it. And before an account claims,
  attaches, or adopts a record, every user already holding access must be proven there
  too.
- **A connect/callback flow that trusts whoever finishes it:** OAuth connects, referral
  callbacks, integration links. State must be bound to the signed-in owner who started
  it; a callback that acts for "whoever shows up" lets anyone connect their account to
  anyone's resource.
- **Viewer's context written onto the record:** a read or editor-load path that fills
  the record's fields from the *viewer's* environment (their latest install, their
  site) silently re-assigns ownership. Reads don't write; when they must, only for the
  owner, only with owner-owned values.
- **Confused deputy:** a low-privilege caller triggers an internal high-privilege call
  without scope narrowing (a user endpoint that calls an admin service with the user's
  raw identifiers). The deputy's authority is the vulnerability.
- **An entitlement/limit enforced only in a wrapper** (BFF, proxy, tool boundary,
  admin UI) while the endpoint doing the work has none - see `specs/06` for the
  rate-limit twin of this.

## How to review (static)

1. For every endpoint row in the ledger, fill the authz column: what proves the caller
   may act? "Auth middleware" is not an answer; name the check and the layer.
2. Trace every caller-supplied identifier from boundary to storage (the endpoint
   checklist does this per-route).
3. Grep the anti-patterns: unscoped `find(`, `present? || has_access` (an access check
   written "missing OR allowed" skips the check for every record that exists - invert to
   "exists AND allowed"), `only:` auth filter lists (auth should cover every action,
   `except:` the public ones - an action left off an `only:` list is unguarded),
   raw-id loads in fallback branches.
4. Check every "grant" verb (attach, adopt, claim, share, invite, connect, add) for
   the flow rules above.
5. Verify admin/staff detection per the function-level rules.

Per-stack scoping idioms (`current_user.things.find`, queryset filtering, repository
scoping): `references/stack-guides.md`.

## Probes (dynamic)

The two-account matrix - full procedure in `playbooks/two-account-authz.md`: victim
account A, attacker account B, signed-out, same-tenant member, staff/admin. For every
state-changing endpoint: B touching A's ids, every identifier position, method overrides,
mass-assignment extras, and the fallback branch.

## Severity defaults

- Cross-tenant read of sensitive data / cross-tenant write / privilege escalation to
  staff: **Critical**
- Cross-tenant read of non-sensitive data: **High**
- Mass assignment on a permission column: **Critical**; on a benign column: **Medium**
- Enumeration of other tenants' existence (counts, uniqueness errors): **Medium**
- Admin detection by email domain substring: **High** (it's a staff bypass waiting for
  a domain registration)
