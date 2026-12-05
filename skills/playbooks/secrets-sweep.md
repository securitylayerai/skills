# Playbook — secrets sweep

**Spec:** `specs/02` · **Safety:** read-only by design; verifying a found credential
is a decision, not a reflex (record it in the engagement log).

## The sweep

1. **Tree scan** — current working copy, all files:

```bash
gitleaks detect --source . --report-path tool-output/gitleaks.json
# or: trufflehog filesystem . --only-verified=false
```

2. **History scan** — every commit, every branch (the part teams forget):

```bash
gitleaks detect --source . --log-opts="--all" --report-path tool-output/gitleaks-history.json
# or: trufflehog git file://.  (also scans refs)
```

3. **Client bundles** — built frontend output (build the app if needed):

```bash
grep -rEoh "(sk_live_[a-zA-Z0-9]+|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|xox[baprs]-[A-Za-z0-9-]+|AIza[0-9A-Za-z_-]{35})" dist/ | sort | uniq -c
# plus: *.map files present? open one and skim for keys/paths
```

4. **Image history** (if images are built in phase 4):

```bash
docker history --no-trunc <image>    # look for ARG/ENV lines carrying secrets
trivy image --scanners secret <image>
```

## Pattern families (when grepping by hand)

```
AWS:          AKIA[0-9A-Z]{16}
Google:       AIza[0-9A-Za-z_-]{35}  ·  service-account JSON ("type": "service_account")
Stripe:       sk_live_  ·  rk_live_
GitHub:       ghp_  ·  gho_  ·  github_pat_
Slack:         xox[baprs]-
Twilio:       SK[0-9a-f]{32}  ·  AC[0-9a-f]{32}
SendGrid:     SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}
OpenAI/Anthropic: sk-[A-Za-z0-9_-]{20,}
Private keys: -----BEGIN (RSA|EC|OPENSSH|PGP)? ?PRIVATE KEY-----
JWTs:         eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.
DB URLs:      (postgres|mysql|mongodb(\+srv)?|redis|amqp)://[^:]+:[^@]+@
Generic:      (api[_-]?key|secret|token|password|passwd|pwd)["' ]*[:=]
```

Generic catches need eyeballing — most are placeholders. **Verify before filing:**
is the value used in real code paths? does `.env.example` reference it (placeholder)
or does runtime config (a secret, nothing committed)?

## Triage per hit

1. Real or placeholder? (placeholder examples, docs marked "replace me", test
   fixtures with obvious fakes — downgraded to notes)
2. Committed where? (file:line or commit sha) — history hits note when it was
   removed and whether rotation followed
3. What does it unlock? (name the system, its privilege, its scope)
4. Client-reachable? (frontend bundle hit = worst case)
5. Rotation evidence? (a removed-but-never-rotated history secret is live until
   proven otherwise)

## Verifying a live credential (only when authorized)

- The minimal check that proves validity (one authenticated request, `whoami`-style)
- Never exfiltrate the secret anywhere; never print it unmasked
- Record in the engagement log: what was verified, when, by whom's authority
- If unauthorized: the finding stands on exposure + system named; note
  "validity unverified"

## Evidence

`tool-output/` keeps the raw reports; each finding cites the masked value
(`sk_li•••••••abcd`), the location, the system it unlocks. For client-bundle hits:
the bundle file and the page that loads it.

## Common outcomes

- Live third-party key in a committed config: High (Critical if prod + privileged)
- Secret in git history, removed but unrotated: High
- Secret reachable from client bundle: Critical
- Service-account file committed: Critical
- Placeholder committed as if real: Low (clean up)
