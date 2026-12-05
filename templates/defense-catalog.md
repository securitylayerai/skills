# Defense catalog template — `defense-catalog.md`

The engagement's shared inventory of protective code. Lanes partition the repo
(and each lane sees only its slice), but defenses are shared: a lane that never
reads the CSRF middleware still needs to know it exists. The catalog is built
in phase 1, grown in phase 2, and consulted before any "none" verdict — no
finding says "no defense" without checking it, and no elimination stands
without a citation here.

```markdown
# Defense catalog — <slug>

Built in phase 1 (recon), grown as lanes discover shared guards. Every entry
cites where the defense lives and how it was verified. A defense entry here is
not proof it works everywhere — it's the list phase-2 lanes must check before
claiming its absence.

| Defense | Kind | Where (file:line) | How verified | Covers | Gaps/notes |
|---|---|---|---|---|---|
| CrossSiteWriteGuard | cross-site write guard | concerns/cross_site_write_guard.rb | code-read (auth lane) + live probe on 1 endpoint | cookie-auth writes in ~8 controllers | opt-in — list of exempt controllers in F-031 |
| stripe webhook signature | webhook HMAC | services/stripe_checkout/… | code-read (payments lane) | stripe webhook endpoints | replay/idempotency verified; account-match present |
| sanitize on comment create | output sanitizer | comments_controller.rb:127 | code-read + PoC family inert | comments create path | reviews path NOT covered (F-034) |
| SafeRemoteUrl | SSRF allowlist | lib/safe_remote_url.rb | code-read (lib lane) | callers that use it | weather endpoint bypasses it (F-039) |

## Coverage gaps named by this catalog

<One line per known hole: which defense, which surface it doesn't reach, which
finding owns it — e.g. "CrossSiteWriteGuard opt-in → 54 controllers
uncovered (F-031)".>

## Rules

- **Build first, verify against, grow during.** Phase 1 seeds it from the auth
  mechanisms and shared middleware; every phase-2 lane reads it before its
  first elimination and appends shared guards it discovers.
- **No uncited eliminations.** An input/finding is eliminated only with a
  catalog citation (or an inline file:line if the defense is partition-local).
- **Gaps are findings' feeders.** A catalog gap ("covers X, not Y") usually
  maps 1:1 to a shape-level finding — link them.
```
