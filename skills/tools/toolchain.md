# Toolchain - optional tools, install and use

All tools are **optional accelerators**. The core of this suite is the line-by-line
protocol and the playbooks; where a tool is missing, its section degrades to manual
grep + reading, never to skipping. Raw output always goes to
`engagements/<slug>/tool-output/`.

Install lines are HomeKit-style (`brew`); adapt per platform. Pin versions in CI.

## Secrets

| Tool | Use | Notes |
|---|---|---|
| `gitleaks` | tree + git history secret scan | `gitleaks detect --source . --redact --no-banner --log-opts="--all" --report-path …/gitleaks.json` (history: `--log-opts="--all"`; tree only: omit). **Always `--redact`.** |
| `trufflehog` | deeper detectors | `trufflehog git file://. --json --no-verification > …/trufflehog.jsonl`, read only via `jq` on the `Redacted` field - never print `Raw`. Provider verification only when `targets.yaml` authorizes it. |

Secret scanners never print full credential values to the terminal: redaction on,
reports written to `tool-output/` and read only through the masked summaries in
`playbooks/secrets-sweep.md` (procedure, masking helper, and triage).

## SAST

| Tool | Use | Notes |
|---|---|---|
| `semgrep` | cross-language taint/pattern rules | `semgrep --config auto --json --output …/semgrep.json`; tune configs per stack - `p/typescript`, `p/ruby`, `p/python`, `p/golang`, `p/java`, `p/security` |
| `brakeman` | Rails-only | `brakeman -o …/brakeman.json` - high signal in Rails repos |
| `bandit` | Python-only | `bandit -r . -f json -o …/bandit.json` |
| `gosec` | Go-only | `gosec ./...` |
| `codeql` | deep, needs setup | worth it for large engagements; skip for quick passes |

SAST output is **leads, not findings** - verify the taint path before filing
(`prompts/phase-2-static-analysis.md` Part A).

## Dependencies (SCA)

| Tool | Use | Notes |
|---|---|---|
| `osv-scanner` | cross-ecosystem manifests + lockfiles | `osv-scanner scan --lockfile <lock> --format json --output …/osv.json` (run per lockfile) |
| `pnpm audit` / `npm audit` | JS | `pnpm audit --prod --json > …/pnpm-audit.json` |
| `bundler-audit` | Ruby | `bundle audit check --format json --output …/bundler-audit.json` |
| `pip-audit` | Python | `pip-audit -r requirements.txt -f json -o …/pip-audit.json` |
| `cargo audit` / `govulncheck` | Rust / Go | per-ecosystem natives |

Reachability triage: `specs/14` - a CVE without a reachable path is upgrade hygiene.

## Containers / images

| Tool | Use | Notes |
|---|---|---|
| `trivy` | image vulns + secrets + misconfig | `trivy image --scanners vuln,secret,misconfig --format json --output …/trivy.json <image>` (trivy masks secret matches); also `trivy config` for IaC (Dockerfile, k8s, helm) |
| `grype` | image vulns | alternative to trivy |
| `docker history --no-trunc <image>` | build-secret leak check | ARG/ENV lines only, values masked - command in `playbooks/secrets-sweep.md` |

## Dynamic

| Tool | Use | Notes |
|---|---|---|
| `curl` / `httpie` | everything | the workhorse; transcript capture per the playbooks |
| `ffuf` / `feroxbuster` | route/param discovery | `ffuf -u https://host/FUZZ -w wordlist.txt -mc 200,301,302,401,403 -rate 2`; respect rules of engagement |
| `sqlmap` | SQLi confirmation | **only** on prefixed test data: `--batch --level=1 --risk=1 --technique=B --threads=1`; manual twin-payload proofs preferred for findings |
| `jwt_tool` | JWT tampering | alg swaps, exp claims; or any local decoder + script |
| `websocat` | websocket probing | if the target has realtime surfaces |
| `nuclei` | template-driven checks | useful against authorized staging; noisy - select templates, don't run everything |

## Git / CI

| Tool | Use |
|---|---|
| `git log -p -- <guard files>` | deleted/loosened security code over history |
| lockfile diff review | `git log -p -- pnpm-lock.yaml` (or per ecosystem) for dependency downgrades and new names |

## Discipline

- Rate-limit every network tool (rules of engagement, `specs/00`).
- Secret values never reach tool output: scanners redact, greps mask
  (`playbooks/secrets-sweep.md` § "Credential handling rule").
- Tools never write findings directly - humans/agents verify taint and write the
  finding with evidence.
- Tool versions recorded in the engagement log (reproducibility).
- Where a tool is unavailable, say so in the report's coverage section; the manual
  protocol still ran.
