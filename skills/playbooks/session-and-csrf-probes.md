# Playbook — session and CSRF probes

**Specs:** `specs/07`, `specs/03` · **Requires:** authorized environment

## Cookie audit (can be static from config; dynamic confirms)

```
For every cookie the app sets (login, session, CSRF, remember-me):
  Secure?  HttpOnly?  SameSite (Lax/Strict/None)?  Path/Domain?
Any SameSite=None cookie: the cross-site write tests below are mandatory.
```

## Cross-site write probes

For every cookie-authenticated state-changing endpoint (from the ledger, priority
order):

```
1. Same request with Origin: https://attacker.example   → expect refusal
2. Same request with Sec-Fetch-Site: cross-site          → expect refusal
3. Plain form POST (no preflight possible) with:
     _method=delete (and put) where the framework honors overrides
   → expect refusal (CORS never runs for form POSTs)
4. Content-type juggling: application/json sent as text/plain form trick
```

Record which guard fired (token, origin check, SameSite) — the blocked-attacks
inventory names the mechanism. A 200 on any of the above is a finding; note *which*
endpoints are exempt and why ("it's only an API route" is not a reason — cookies
ride APIs).

## Session lifecycle

```
Fixation:   set/observe the session cookie pre-login → login → cookie value must change
Rotation:   privilege change (staff elevation, MFA add) → cookie must change
Logout:     logout → replay the old cookie/token on an authenticated endpoint
            → expect 401 (server-side invalidation, not cookie clearing)
Password:   change password as A → A's other sessions and issued tokens
            (where the model allows) must die
Adoption:   (see two-account playbook § Special flows) → old sessions must be cut
```

## JWT / bearer probes

```
1. Strip the signature (header + payload + empty sig)        → expect 401
2. alg: none variant                                         → expect 401
3. Swap HS/RS if both are accepted anywhere                 → expect 401
4. Expired token (exp in the past)                          → expect 401
5. exp removed / far-future                                 → server must enforce its own policy
6. Token for a deleted/deactivated user                     → expect 401
7. Tamper one payload character (re-sign if secret known)   → expect 401
8. Presence-only test: valid session cookie + Authorization: Bearer x
   on a bearer-required route                                → expect 401,
   a 200 means the route checks shape, not value
```

Tools: any local JWT decoder; `tools/toolchain.md` lists helpers. Keep the secret out
of evidence unless already public.

## OAuth / login-redirect probes

```
return_to / next / redirect params:
  %2F%2Fattacker.example      (protocol-relative)
  %5C%2Fattacker.example      (backslash form)
  %2F%09%2Fattacker.example   (tab before slashes)
  %40attacker.example          (@ form)
  javascript:alert(1)          (legacy engines)
  //attacker.example and /attacker.example (full path where a path was expected)
Each: does the victim land on- or off-site? Record the Location header.
OAuth state:
  finish the flow signed out; finish as B with A's state; reuse a state;
  state with garbage appended → each must be refused
```

## CSRF token quality (if token-based)

```
Token missing → expect refusal
Token from another session → expect refusal
Token from same session, older request → per design; note
Token in a GET-rendered form reused after login of a different user → expect refusal
```

## Evidence

Each probe: request (headers minus secrets) + response + a one-line verdict.
Session lifecycle probes include before/after cookie values (masked). Off-site
redirects include the final `Location` chain.

## Common outcomes

- JSON write endpoint with no cross-site guard + `SameSite=None`: High
- `_method=delete` form POST accepted: High
- Logout leaves server session alive: Medium
- alg confusion / no exp enforcement: High
- Presence-only bearer on a cookie-fallback route: High
