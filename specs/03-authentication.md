# 03 — Authentication

**OWASP:** A07:2021 Identification and Authentication Failures · **API Top 10:**
API2:2023 Broken Authentication · **ASVS:** V2 · **WSTG:** AUTHN ·
**Playbook:** `playbooks/session-and-csrf-probes.md` (overlaps with `specs/07`)

The attacker's goal: become someone else — a specific victim, any user, or a staff member —
without their password.

## What to verify, per flow

For **every** way a user (or system) proves identity:

### Password flows
- Credential storage: bcrypt/argon2/scrypt with sane cost? MD5/SHA1/plain is a finding.
- Brute-force resistance: rate limits or lockout on the login endpoint (at the endpoint
  that does the work — a wrapper's limit doesn't count; see `specs/06`), per-account and
  per-IP.
- User enumeration: identical responses/timing for "wrong password" vs "no such user" on
  login, registration, and password reset.
- Password policy: length-first; check composition rules don't enable trivial bypasses.
- Breached-password checks are nice-to-have; note absence, don't file.

### Recovery and ownership proofs (the richest target)
- **Reset tokens:** entropy, expiry, single-use, bound to the account, constant-time
  comparison, not logged, not in referrer.
- **Magic links:** same properties; also: what happens when the link lands on an account
  that already exists? Does proving an inbox silently adopt an existing account (with its
  old sessions, passwords, and tokens still live)? Account adoption on proof of email
  must cut every prior way in (sessions, tokens, API keys) — see known-traps.
- **Email change:** does changing email force re-auth or notify the old address? Does a
  pending (unverified) email take effect immediately?
- **An unauthenticated signal treated as ownership proof:** pixel opens, webhooks naming an
  address, or "I clicked a link" that isn't the secret itself must not set
  verified/confirmed flags. Only a secret the inbox receives or a verified identity
  provider proves an inbox.

### Pre-registration and claim flows
- Can an attacker pre-register a victim's email before the victim signs up (password
  signup without email verification)? What does the first verified sign-in inherit, and
  what access does it cut?

### OAuth / OIDC / SSO / platform tokens
- `state` bound to the session that started the flow (a bare id or unsigned value lets
  anyone finish the flow as anyone — see known-traps), PKCE where the client is public.
- Callbacks: refuse when nobody is signed in; refuse `state` that isn't ours; check the
  signer still owns the resource before exchanging tokens.
- Identity binding: the account landed on is the account bound to the verified external
  id — not "whatever account has the same email", and an existing binding is never
  silently overwritten.
- Platform tokens (ecommerce/CMS signed instances, session tokens): verify the
  signature, the audience, and the signer's relation to the resource before trusting
  anything inside.

### Tokens and service auth
- JWT: `alg` pinned (no `none`, no HS/RS confusion — see `specs/13`), `exp`/`nbf`
  enforced, `iss`/`aud` checked, keys rotated, no secrets weak enough to brute.
- Service-to-service tokens: does the token carry a user, or just "a trusted caller
  called"? An endpoint accepting a service token that also takes user identifiers from the
  request must verify ownership itself (see `specs/04`).
- **Presence-only checks:** a route that requires a token's *shape* but never verifies its
  value — especially where a fallback (cookie) also works — is a finding. Where a bearer
  is required, identity comes from that bearer.
- API keys: entropy, scoping, revocation, and whether they're bearer-equivalent forever.

### Multi-factor
- Present on sensitive actions, not just login? Second-factor bypass via "remember this
  device" entropy? Reset flows that skip it?

## How to review (static)

- Trace each flow end to end: the page that starts it, the endpoint that verifies, the
  session/token it mints, and every state column it writes (`verified`, `confirmed`,
  `last_login`). Find the branch where verification is skipped or assumed.
- Grep for verification opt-outs: `skip_before_action`/`except`/`only` lists on auth
  filters, middleware that only checks *presence*, `rescue` blocks that return success,
  fallback paths when the primary verifier fails (legacy fallbacks are a classic hole).
- Check account-change actions (email, password, MFA) for re-auth and notification.
- Read the tests for auth flows — tests encode what the team *believes* happens; verify
  the belief.

## Probes (dynamic)

- Login: wrong user, wrong password, no user — compare responses and timing.
- Reset: request for a nonexistent user; use a real token twice; use an expired one;
  tamper one character.
- OAuth/callback: finish the flow signed out; finish with another user's state; reuse
  state; state with garbage appended.
- Tokens: expired, malformed, wrong-audience, alg-tampered (details in
  `specs/07` and the session playbook).

## Evidence to capture

Request/response pairs per probe, before/after state (which session got signed in, what
`verified` flags changed). If account adoption is found: exact steps proving the old
session was or wasn't cut.

## Severity defaults

- Full account takeover (adoption, reset hijack, token forgery): **Critical**
- Authentication bypass on an endpoint: **Critical**
- Enumeration + brute-force-able login on a valuable account class: **Medium–High**
- Weak enumeration signal (timing/message differences): **Low**
- Missing notification on email/password change: **Medium**
