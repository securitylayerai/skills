# 02 - Secrets and configuration

**OWASP:** A02:2021 Cryptographic Failures · A05:2021 Security Misconfiguration ·
**API Top 10:** API8:2023 Security Misconfiguration · **ASVS:** V2, V6, V14 ·
**Playbook:** `playbooks/secrets-sweep.md`

The attacker's goal: find one credential, key, or token that unlocks a system - in the
repo, in history, in a client bundle, or in a config default that turns a defense off.

## Where secrets hide

**In the tree (committed):**

- `.env*` files, `*.env`, `secrets.*`, credential JSON/YAML committed by accident
- Keys and certs: `*.pem`, `*.key`, `*.p12`, `*.crt`, id_rsa, service account files
- Test fixtures, seeds, and sample data containing real-looking credentials (staging creds
  in tests are real creds with a friendlier name)
- Docs, tickets, README, comments that paste a "temporary" token
- Config files for third-party CLIs (client_secrets.json for OAuth apps is a classic)
- Dumps and exports committed to the repo (`.sql`, `.csv` with PII - also a
  `specs/10` finding)

**In history:** deleted-but-never-rotated secrets. Sweep the full git history -
`playbooks/secrets-sweep.md` has the tooling. A secret in history is live until rotated.

**In client bundles:** server secrets imported into client-reachable code (framework
conventions differ - check the bundling rules in `references/stack-guides.md`). Grep the
built output for key shapes, and check `.map` files while you're there.

**In generated artifacts:** build output, Docker images (`tools/toolchain.md` - trivy
secret scanning), logs committed to the repo, error screenshots in docs.

**Pattern families** (grep recipes in the playbook): AWS access keys (`AKIA…`), Google
API keys / service account JSON, Stripe (`sk_live_`, `rk_live_`), payment-platform
secrets, ecommerce/CMS platform secrets, Twilio, SendGrid, Mailgun, GitHub tokens
(`ghp_`, `gho_`), Slack (`xox[baprs]-`), OpenAI/Anthropic keys, private key headers,
JWTs, database URLs with embedded credentials, webhook signing secrets, generic
`(api|secret|token|password|key)` assignment near a value that looks opaque - and
**`secret-in-fallback`**: a hardcoded fallback for a secret env var
(`ENV['STRIPE_KEY'] || 'sk_live_…'`, `process.env.KEY ?? "literal-secret"`) -
the secret ships in source even where env is set in prod, and the fallback quietly
becomes the real credential when env is missing. Grep `\|\|` / `??` / `rescue`
near env reads of secret-named variables.

## Configuration review

Config is security when it decides whether a defense runs:

- **A protection behind an env flag no environment sets.** For every security-relevant
  conditional (`if ENV['RATE_LIMIT_ENABLED']`), trace who sets it in every environment.
  A control that defaults off and nobody enables is a finding even though the code is
  "there". Rule of thumb to verify: protections default ON; flags can only turn them off;
  and the flag is set in every environment's actual config.
- **Debug/verbose modes** reachable in production: stack traces, query logging, debug
  routes, verbose error responses.
- **Permissive defaults:** CORS `*` with credentials, `DEBUG=True`, `ALLOWED_HOSTS=*`,
  TLS verification disabled (`NODE_TLS_REJECT_UNAUTHORIZED=0`,
  `InsecureSkipVerify: true`, `verify_mode: NONE`), wildcard origins, `trust all
  proxies`.
- **Secrets in deploy config:** values files, configmaps, CI variables echoed into logs,
  build args baked into images (visible in image history).
- **Where credentials live:** env vars vs. files vs. a secrets manager; who can read
  them; rotation story; whether prod and staging share credentials.

## How to review (static)

1. Run the secrets sweep (playbook) - full history, all branches.
2. For every hit: confirm it's a secret (not a placeholder), identify the system it
   unlocks, record file:line (or commit).
3. Trace each secret to its use: is it in server-only code, or reachable from a client
   bundle?
4. Review every security-relevant config conditional per above.
5. Compare `.env.example` against what the code reads: flags read by code but set nowhere
   are suspect; flags set nowhere and read only in one environment more so.

## Probes (dynamic, when authorized)

- Known-config debug endpoints (framework defaults - see stack-guides): `.env` files
  accidentally served, `/debug`, `/config`, `actuator/env` style routes.
- Error responses: do they leak stack traces, SQL, env values, internal hosts?
- Client bundle fetch + grep for the pattern families.

## Evidence and masking

**Credential values never enter agent context.** Every sweep command prints
locations and masked values only - secret scanners run with redaction
(`gitleaks --redact`), raw reports stay in `tool-output/` unread, and hand greps
pipe through the playbook's `mask` helper. Triage (real vs placeholder, what it
unlocks, where it's reachable) works from location, rule id, masked value, and
the surrounding code - none of which needs the full secret. If a full value is
ever needed for an authorized validity check, the human operator handles it.

Findings and evidence show first 4 + last 4 characters of a secret only - never the full
value. `Where` cites file:line or commit. Verifying a found credential (does it work?) is
a decision per `specs/00` rules of engagement, recorded in the engagement log - never a
reflex.

## False positives

Placeholders (`YOUR_API_KEY`), example docs values, revoked/test creds clearly labeled,
public identifiers that are not secrets (publishable keys, account ids). Verify before
filing; a "secret" that isn't is noise that costs trust.

## Severity defaults

- Live credential, privileged system, in a public repo or client bundle: **Critical**
- Live credential in a private repo/history: **High**
- Security control behind an unset flag: **High** (the defense doesn't run)
- Debug/verbose mode reachable in production: **Medium** (escalate with what it leaks)
- Secret in a test fixture that also works elsewhere: **Medium**
- Placeholder committed as if real: **Low**
