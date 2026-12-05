# Playbook - secrets sweep

**Spec:** `specs/02` · **Safety:** read-only by design; verifying a found credential
is a decision, not a reflex (record it in the engagement log).

## Credential handling rule (read first)

Secret values never enter tool output, the conversation, or any engagement file.
Every command in this playbook is written so that it prints **locations and
masked values only**:

- Scanners run with redaction on (`gitleaks --redact`) or write to a file that
  is only ever read through a masking filter (trufflehog → `jq` keeping the
  `Redacted` field, never `Raw`/`RawV2`).
- Hand greps print `file:line` plus a first-4/last-4 mask - never the match.
- Raw scanner reports in `tool-output/` are not `cat`-ed, opened, or pasted.
  Triage works from the redacted summaries below. If a full value is genuinely
  needed (authorized validity check), the human operator reads it directly -
  the agent does not.
- If a command would print a full value (a tool without a redact mode, an
  unfamiliar output format), don't run it - use the masked variant or stop and
  ask.

The masking helper used below (first 4 + last 4, per `specs/02`):

```bash
mask() { awk -F: '{v=$NF; if (length(v)>8) v=substr(v,1,4)"…"substr(v,length(v)-3); else v="••••"; $NF=v; print}' OFS=:; }
```

## The sweep

1. **Tree scan** - current working copy, all files:

```bash
gitleaks detect --source . --redact --no-banner --report-path tool-output/gitleaks.json
jq -r '.[] | "\(.File):\(.StartLine)  \(.RuleID)"' tool-output/gitleaks.json
```

2. **History scan** - every commit, every branch (the part teams forget):

```bash
gitleaks detect --source . --redact --no-banner --log-opts="--all" --report-path tool-output/gitleaks-history.json
jq -r '.[] | "\(.Commit[0:10]) \(.File):\(.StartLine)  \(.RuleID)"' tool-output/gitleaks-history.json
```

Alternative (deeper detectors): trufflehog, output to file, read only through
the redacting filter:

```bash
trufflehog git file://. --json --no-update --no-verification > tool-output/trufflehog.jsonl 2>/dev/null
jq -r '[.DetectorName, (.SourceMetadata.Data.Git.file // .SourceMetadata.Data.Filesystem.file), (.SourceMetadata.Data.Git.line|tostring), .Redacted] | @tsv' tool-output/trufflehog.jsonl
```

Provider verification stays off (`--no-verification`)
unless `targets.yaml` authorizes validity checks - verification sends the found
credential to the provider.

3. **Client bundles** - built frontend output (build the app if needed). Print
   locations with masked values, never the raw match:

```bash
grep -rEon "(sk_live_[a-zA-Z0-9]+|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|xox[baprs]-[A-Za-z0-9-]+|AIza[0-9A-Za-z_-]{35})" dist/ | mask
# plus: *.map files present? list them (ls dist/**/*.map); grep them with the same | mask
```

4. **Image history** (if images are built in phase 4):

```bash
# ENV/ARG lines only, values masked
docker history --no-trunc --format '{{.CreatedBy}}' <image> | grep -E '(ENV|ARG) ' \
  | sed -E 's/=([^ ]{4})[^ ]{1,}([^ ]{4})/=\1…\2/g; s/=([^ ]{1,8})( |$)/=••••\2/g'
# trivy masks secret matches in its own output; keep JSON in tool-output/
trivy image --scanners secret --format json --output tool-output/trivy-secrets.json <image>
jq -r '.Results[]? | .Target as $t | .Secrets[]? | "\($t):\(.StartLine)  \(.RuleID)"' tool-output/trivy-secrets.json
```

## Pattern families (when grepping by hand)

Always `grep -rEon '<pattern>' <path> | mask` - never plain `grep` or `-o` without
the mask.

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

Generic catches need eyeballing - most are placeholders. **Verify before filing:**
is the value used in real code paths? does `.env.example` reference it (placeholder)
or does runtime config (a secret, nothing committed)?

## Triage per hit

1. Real or placeholder? (placeholder examples, docs marked "replace me", test
   fixtures with obvious fakes - downgraded to notes)
2. Committed where? (file:line or commit sha) - history hits note when it was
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
