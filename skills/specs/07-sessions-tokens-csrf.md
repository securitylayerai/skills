# 07 - Sessions, tokens, and CSRF

**OWASP:** A01:2021, A07:2021 · **API Top 10:** API2:2023 · **ASVS:** V3 · **WSTG:**
SESS · **Playbook:** `playbooks/session-and-csrf-probes.md`

The attacker's goal: reuse, forge, fix, or ride someone else's session - or get the
victim's browser to make a request they didn't intend.

## Sessions

- **Cookie attributes:** `Secure`, `HttpOnly`, and a `SameSite` chosen deliberately.
  `SameSite=None` (needed when the app is embedded cross-site) is fine **only** with an
  explicit cross-site write guard - see CSRF below.
- **Fixation:** session id regenerated on login and on privilege change? A pre-login
  session id controlled by the attacker that survives login is takeover.
- **Rotation on privilege change:** staff elevation, MFA add, account merge.
- **Invalidation:** logout kills the server-side session (and refresh tokens / issued
  API tokens if the model allows) - not just clears the cookie. Password change /
  email change / account adoption cuts every prior session and token (`specs/03`
  cross-ref).
- **Session store:** what's stored in the cookie vs server-side? Anything signed but
  client-visible is readable; anything encrypted is only as strong as the key.
- **Concurrent session policy:** unlimited parallel sessions is a policy choice; stale
  session caps are a mitigation; note, don't file, unless it weakens a stated control.

## CSRF and cross-site writes

The browser attack: another site makes the victim's browser send an authenticated
request. Guards, in descending reliability:

1. **Token-based CSRF:** per-session token, verified server-side on every
   cookie-authenticated write - JSON endpoints included (framework defaults that skip
   `.json` requests are a hole). Token must be unguessable and not accepted from
   headers the attacker can set cross-site without preflight.
2. **`Sec-Fetch-Site` / `Origin` checks:** modern, cheap, effective - verify against
   the request's actual site, fall back gracefully for old browsers.
3. **`SameSite` cookies:** helps, but `SameSite=None` apps need 1 or 2 anyway.

What breaks each guard:

- Guard skipped for a content type ("we're JSON, browsers can't send JSON
  cross-site" - they can, via `fetch` with preflight *allowed* by CORS, or via forms
  with `text/plain` tricks).
- **`_method` overrides:** a plain form POST with `_method=delete` becomes DELETE
  server-side with no preflight - CORS never runs. Treat every override-able write as
  cross-site reachable.
- Token not required on a route ("it's only an API route" - cookies ride APIs too).
- Token compared non-constant-time (usually theoretical; note with crypto spec).

## Bearer tokens and JWTs

- `alg` pinned; `none` rejected; HS/RS confusion impossible (a token signed with the
  public key's *content* as an HMAC secret - see `specs/13`).
- `exp` enforced server-side (never trust the client's claim); `nbf`; `iss`/`aud`
  checked; user still exists and is still active on each use.
- **Where a route requires a bearer, identity comes from that bearer:** a route that
  checks only that a bearer is *present* (then falls back to the session cookie) lets
  any sibling origin ride the cookie with `Bearer x` - the presence-only trap in
  known-traps.
- Storage: localStorage/sessionStorage multiplies XSS blast radius (`specs/12`
  cross-ref); httpOnly cookies preferred where the model allows.
- Refresh model: single-use, rotating, revocable; a leaked refresh token's lifetime.
- Token exchange/handoff tokens: single-use, short expiry, bound to the flow that
  issued them (see `specs/03` for the flow rules).
- Logout invalidates bearer tokens where the model allows (denylist/JTI or short
  expiry - record which).

## OAuth (session side)

- `state` unguessable and bound to the initiating session (see `specs/03` for the full
  flow rules).
- Post-login redirects: `return_to`/`next`/`redirect` params validated as same-site
  paths - `\A/` not followed by `/` or `\`, no control characters, no `javascript:` -
  re-checked at the point of use, not just at storage. Full URLs to other hosts only
  with a signature. Open redirects are `specs/09`'s sibling; login-flow redirects are
  session-hijack adjacent (the OAuth popup tab-drop).
- PKCE for public clients; exact redirect URI matching.

## How to review (static)

- Read the session store config, cookie config, and CSRF middleware; list which routes
  are exempt and why. Exemptions are the finding surface.
- Grep for opt-outs: `skip_before_action :verify_authenticity_token`, `csrf: false`,
  `SameSite` overrides, `credentials: 'include'` fetches, `withCredentials`.
- Check every cookie set in code (not just the framework's session) for the attributes.
- For JWT verification: the exact library call and options (algorithms, issuer,
  audience, expiry leeway).
- Check the `_method`/override config.

## Probes (dynamic)

Full procedure in `playbooks/session-and-csrf-probes.md`: cookie attribute audit;
cross-site write with `Origin`/`Sec-Fetch-Site` set (expect refusal); form POST with
`_method=delete`; fixation (set a pre-login cookie, login, check rotation); JWT
tampering (alg swap, expiry removal, signature strip); token reuse after logout;
`return_to` payload families (`%2F%2Fevil.com`, `%09`, `javascript:`).

## Severity defaults

- CSRF on a privileged/state-changing write: **High** (Critical for money or
  account-change actions)
- Presence-only bearer check: **High**
- Session fixation on login: **High**
- Missing logout invalidation of live tokens: **Medium**
- Weak SameSite with no other guard: **Medium**
- Open redirect on a login flow: **Medium**; elsewhere: **Low**
