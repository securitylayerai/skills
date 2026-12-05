# 15 - Infrastructure and deployment

**OWASP:** A05:2021 Security Misconfiguration · **API Top 10:** API8:2023 ·
**ASVS:** V14, V9 · **WSTG:** CONFIG

The attacker's goal: reach what shouldn't be reachable, spoof where they came from, or
read what the platform leaks.

## Containers and images

- Dockerfile review: USER (root by default is a finding), multi-stage separation,
  secrets in layers (`docker history`, values masked - `playbooks/secrets-sweep.md`), `COPY .` bringing `.env`/`.git` into images,
  healthchecks, exposed ports beyond the needed ones.
- Compose files: host binds (`0.0.0.0:`), privileged services, shared volumes with
  secrets, networks spanning trust zones, database ports published to the host.
- Image scanning (trivy/grype - `tools/toolchain.md`) on the built image.

## Orchestrator and deploy config (helm/k8s/values)

- Service accounts: which pods run as which SA; automount of token where unused;
  privileged/`hostNetwork`/`hostPath` holdouts.
- Secrets: in values files/configmaps (plaintext - a finding), mounted files, env
  from secrets; image pull secrets scoping.
- Network policies: default-deny between namespaces? Databases reachable from every
  workload? Admin surfaces on the internal network *is* the boundary (`specs/09`
  makes SSRF the bypass).
- Resource limits present (DoS containment); probes/readiness sane.
- Deployment values per environment: the prod values are the ones that matter; diff
  them against staging for forgotten security flags.

## Edge and network

- **Proxy trust and client IPs:** which hop is trusted (`X-Forwarded-For` handling,
  trusted proxy ranges, CDN ranges). **Taking the first XFF entry** is the classic
  spoof: a caller can forge bans, whitelists, and rate-limit keys. The app should
  derive the client IP from its trusted-proxy chain config (and the CDN's real-IP
  header when one fronts it).
- TLS: versions/ciphers, HSTS, redirect behavior, cert/key hygiene (committed certs
  are a `specs/02` sibling; dev CAs trusted in prod is a finding).
- WAF/CDN: what it actually blocks; bypass paths (alternate origins, direct-to-origin
  routes); cache rules (authenticated responses cached?).

## Headers

Inventory on a reachable environment (probe level of dynamic testing, or read the
middleware/proxy config statically):

- `Content-Security-Policy` (see `specs/12`)
- `Strict-Transport-Security`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options` / CSP `frame-ancestors`
- `Referrer-Policy` (token-bearing URLs + lax referrer = leak)
- `Permissions-Policy` (camera/mic/geo on pages that don't need them)
- Cookie attributes on every cookie the app sets (`specs/07`)
- `Cache-Control` on authenticated responses (proxies/backs storing private data)

## Runtime configuration

- Debug/development modes off in prod (framework and per-app: error pages, verbose
  logging, dev error handlers).
- Internal/ops surfaces: admin panels, metrics (`/metrics`, prometheus), debug
  (`/debug`), job UIs - network-restricted or auth'd; "internal only" that the
  ingress doesn't actually enforce is a finding.
- Environment parity: the flag that's set in staging but not prod (or vice versa -
  either direction can be the hole; `specs/02`'s unset-flag trap is config *and*
  code).
- Database: network exposure, auth, migrations containing credentials, seed users in
  prod (`admin@example.com / changeme` in the seed file is a finding).
- Scheduled jobs: what they run, with whose credentials, from where.

## How to review (static)

1. Read every Dockerfile, compose file, helm chart/values, deploy script, and the
   ingress/proxy config in the repo.
2. Build the environment matrix: what's set in each environment's config, where the
   config lives, who applies it.
3. Grep for the anti-patterns: `0.0.0.0`, `privileged`, `:latest`, `NODE_ENV=dev`
   near prod, `tls skip`, `verify none`, `any`, `*` in CORS/origins, XFF parsing.
4. Where a live environment is authorized, capture the actual header/cookie/TLS
   surface (tools in `tools/toolchain.md`) and diff against the config's claims.

## Evidence to capture

Config file lines for static findings; header dumps, masked `docker history` ENV/ARG
lines (`playbooks/secrets-sweep.md` - never the raw output), port listings for runtime
ones. Mask any credential in captured headers or config (first 4 + last 4).

## Severity defaults.

- Admin/internal surface reachable from the public internet: **High** (Critical with
  a weak/no auth on it)
- Root containers / privileged pods on sensitive workloads: **Medium**
- Spoofable client IP feeding security logic: **High**
- Missing HSTS/nosniff/frame headers: **Low**
- Secrets in configmaps/values: **High**
- Dev error pages in prod: **Medium**
