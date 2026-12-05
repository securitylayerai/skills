# Playbook - two-account authorization testing

**Spec:** `specs/04` · **Requires:** authorized environment, two test accounts ·
**Highest-yield playbook. Run it first.**

The single most productive dynamic procedure in the suite: impersonate a hostile tenant
and try to touch another tenant's data, everywhere.

## Setup

1. Create (or use) two prefixed accounts: **A (victim)** and **B (attacker)**. Both
   carry the `test_data_prefix`.
2. Seed A with realistic data: a record of every important type (a "site", a
   "widget", an order, an upload, an integration - whatever the product's tenant
   objects are), some with sensitive values.
3. Record A's identifiers: internal ids, UUIDs, labels/handles, natural keys.
   Sequential ids mean enumeration is trivial; UUIDs mean we work from the record.
4. Roles beyond B: a same-tenant member/collaborator (C, if the product has
   collaborator semantics), a staff/admin account (D, or note its absence), and
   signed-out.
5. Capture B's session material (cookie, token) once; reuse it. Same for A's -
   needed to generate ground truth.

### Test-account credentials

Passwords and tokens for test accounts never pass through the agent's context.
The operator exports them before the session (from the location `targets.yaml`
names); the agent refers to them only by variable name:

```bash
# bash (uses ${!name} indirection). Adjust the login path, field names, and cookie name.
# Operator, outside the agent session:  export A_PASSWORD=...  B_PASSWORD=...
# Agent: the login helper reads the variables and keeps only the session cookie
login() {  # login <email> <password-var-name>  → prints nothing, sets $SESSION
  SESSION=$(curl -s -o /dev/null -c - -X POST "$BASE/login" \
    --data-urlencode "email=$1" --data-urlencode "password=${!2}" \
    | awk '$6=="session"{print $7}')
}
login redteam-b@example.test B_PASSWORD   # never a literal password on the command line
```

- Never write a password, token, or cookie value literally in a command, script,
  file, or message - reference `$VAR` only, and never `echo`/`printenv` it.
- If the variables aren't set, stop and ask the operator to export them - don't
  ask for the value in chat, and don't read it from a secrets manager yourself.

## The core loop

For every state-changing and data-reading endpoint in the ledger's endpoint table
(priority order from the attack-surface map):

```
1. Call it as B, with B's own data. Record the response. (baseline)
2. Replace every identifier with A's. Record.
3. Compare: did B get A's data, or change A's state?
4. If refused: try the identifier in every other position it appears
   (path ↔ query ↔ body ↔ header). Some routes only check one position.
5. Try signed-out, C, and D variants where the row's notes say they matter.
```

Automate the mechanical parts (a small script per app: login helper, request helper,
identifier substitution) - but review the responses by hand. The interesting failures
look like success.

## Identifier positions (exhaust them)

- Path params: `/api/widgets/123` → A's `123`
- Query params: `?widgetId=`, `?site=`, `?filter[widget]=`
- Body fields: `{"widgetId": ...}`, including nested and array positions
- Headers: custom `X-User-Id` / `X-Account` / `X-Site` styles the app trusts
- Cookies/params in signed payloads where the client echoes a value
- Composite keys: label + platform, name + URL, instance ids, emails
- **The fallback branch:** endpoints that try a primary lookup then a legacy/raw-id
  fallback - the fallback path is where the check is forgotten

## Mass-assignment probes

On every create/update: send the object's own fields plus one privileged extra at a
time - `role`, `isAdmin`, `owner_id`, `user_id`, `tenant_id`, `price`, `plan_id`,
`verified`, `staff`, `permissions[]`. A 200 that persists the extra is a finding.

## Special flows

- **Connect/OAuth/callback flows:** as B, complete a flow with A's `state`, a bare
  app id, A's label; finish signed-out; reuse a state; garbage suffixes. The rule:
  the callback acts only on state the signed-in owner started (`specs/03`).
- **Share/invite/collaborate:** as B, invite into A's context; accept A's invite from
  B's other identity; over-accept (a member token granting owner).
- **Claim flows:** as B (and signed out), create records carrying A's keys (labels,
  instance ids, emails) - does the flow attach B to A's world, or A to B's?
- **Adoption:** as B, prove an inbox/address that A already uses (magic link to A's
  address on a legacy flow) - does B land in A's account, and does A's old session
  die? (`specs/03`)
- **Aggregates:** as B, run counts/lists/searches that would include A's rows if
  unscoped - compare with ground truth.

## Evidence

For every hit: the exact request (method, path, headers minus secrets, body) and
response, plus before/after of A's record. Save under `evidence/F-NNN/`. For every
*refusal* on a priority endpoint, one line in the endpoint row ("B→A refused,
404") - that's the blocked-attacks inventory.

## Stop conditions

Rate-limited per rules of engagement; stop an endpoint after proof. If a whole
*class* of endpoints shares a helper (scoped lookup), proving the helper twice is
enough - note the class in the finding, don't re-probe all fifty.

## Common outcomes

- IDOR via path param: Critical, extremely common
- IDOR via body/header position only: the position the check forgot
- Fallback-branch IDOR: the "legacy path" that skipped the check
- Mass assignment on `role`/`owner`: Critical
- Count/search cross-tenant: Medium, quietly leaks cardinality
