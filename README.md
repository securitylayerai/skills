<div align="center">

# Security Layer Skills

**Agent-run security review that reads every line - and leaves a work queue your engineers can resolve.**

[![License: MIT](https://img.shields.io/badge/License-MIT-6b34db.svg)](LICENSE)
[![Skills](https://img.shields.io/badge/npx%20skills-install-5865F2.svg)](#installation)

```bash
npx skills add securitylayerai/skills
```

Runs in Claude Code · OpenCode · Cursor · Codex · any agent that reads skills

</div>

---

Security Layer Skills is a full-depth security review and penetration-testing
harness for AI coding agents. Point it at any codebase - any language, any
framework - and it runs a disciplined engagement:

- it **maps the attack surface** (every route, webhook, worker, and trust boundary),
- **reads every first-party file at depth** - or records exactly why it was excluded,
- **probes dynamically** where and only where you authorize it,
- reviews the **supply chain and deployment** (dependencies, CI/CD, containers, config),
- and delivers findings as **self-contained work orders**: severity, proof,
  reproduction steps, a suggested fix, and an acceptance test - a queue an
  engineering agent can resolve one commit at a time.

It is designed to be **honest by construction**: a coverage ledger tracks every
file and endpoint through the run, findings are machine-validated before the
report ships, and the report's coverage statement is computed from the ledger -
never asserted.

## What a run looks like

Every engagement moves through six phases, in order:

```
recon → static review → dynamic testing → supply chain & infra → report → remediation
```

| Phase | What happens | Safety |
|---|---|---|
| 1 Recon | attack surface, trust model, coverage ledger, defense catalog | read-only |
| 2 Static | line-by-line review at assigned depth; input dispositions; coverage critic | read-only |
| 3 Dynamic | playbooks (two-account authz, injection, CSRF, races, SSRF, secrets) | authorized environments only, sandbox-or-don't-execute |
| 4 Supply chain | dependencies w/ reachability, CI/CD, Dockerfiles, helm, env parity | read-only + scans |
| 5 Report | calibration, independent verification, machine validation, INDEX queue | - |
| 6 Remediation | engineering agents work the queue: reproduce → fix → acceptance test → `fix(F-NNN): …` | in your repo |

Every phase is resumable from the ledger. A run ends in exactly one of two
states: **complete**, or **incomplete with an exact reason** - never silently.

The engagement workspace lands in your repo (gitignored), never inside the
skill. The shapes your engagements confirm land beside it in a tracked file,
so they survive skill updates and stay with the code they describe:

```
.security-layer/engagements/<slug>/
├── attack-surface.md        # every entry point and trust boundary, ranked
├── ledger.md                # the coverage ledger - every file, depth, status
├── findings/F-NNN.md        # one work order per finding
├── findings/INDEX.md        # the severity-sorted work queue
└── report.md                # the deliverable

.security-layer/known-traps.md   # tracked: this repo's confirmed shapes
```

## What makes it different

- **Coverage you can check.** Every first-party file is read at its assigned
  depth or excluded with a recorded reason; every endpoint row names its
  authorization check. The ledger is the engagement's memory and the report's
  license. A bundled validator (`tools/validate-findings.cjs`, zero
  dependencies) machine-checks the findings and index before they ship -
  a failing set is an `incomplete` terminal state, not a silent pass.
- **Findings as work orders.** Each finding is written for the engineering
  agent that will fix it: impact with a measured denominator, detailed
  specification with the full code path, numbered reproduction steps, a
  suggested fix at the last trusted decision point, and an acceptance test
  as the definition of resolved. `INDEX.md` is the pickup queue; phase 6 is
  the resolution loop with retest statuses (`fixed` /
  `still-reproducible` / `cannot-confirm`).
- **It learns.** Every confirmed finding adds its *shape* - the rule and the
  check that proves it - to `.security-layer/known-traps.md` in your repo,
  which the next engagement checks by name alongside the skill's seed list.
  Holes found once are never rebuilt quietly, and updating the skill never
  erases what your repo has learned.
- **Precise about uncertainty.** A `needs-validation` record is a complete
  source trace blocked by an unobservable fact (a deployment control, an
  env value, provider behavior): exact blockers, a validation plan, and no
  severity - never a guess presented as a finding.
- **Stack-agnostic, zero-dependency.** ~60 markdown files that work the same
  on a TypeScript monorepo, a Rails app, a Python service, Go, Java, .NET,
  PHP, or a mix - with per-stack route discovery, dangerous sinks, and
  safe-twin pairs. No install beyond the skill itself; the validator is
  optional Node. Nothing phones home.

## What's inside

Start at [`skills/SKILL.md`](skills/SKILL.md) - it routes everything. The map:

### Vulnerability-class specs · [skills/specs/](skills/specs/) · 19

| Spec | What it covers |
|---|---|
| [`00 · Methodology`](skills/specs/00-methodology.md) | the coverage model, depth rubric, rules of engagement, budgets & terminal states |
| [`01 · Recon & attack surface`](skills/specs/01-recon-attack-surface.md) | entry-point inventory, per-repo trust model, route discovery, priorities |
| [`02 · Secrets & configuration`](skills/specs/02-secrets-and-configuration.md) | committed secrets, pattern families, the unset-env-flag trap |
| [`03 · Authentication`](skills/specs/03-authentication.md) | login flows, recovery proofs, account adoption, tokens & service auth |
| [`04 · Authorization & tenancy`](skills/specs/04-authorization-and-tenancy.md) | IDOR, roles, tenant isolation, flows that grant or transfer access |
| [`05 · Injection`](skills/specs/05-injection.md) | SQL, command, SSTI, deserialization, prototype pollution, ReDoS |
| [`06 · API & route security`](skills/specs/06-api-and-route-security.md) | route hygiene, webhooks, GraphQL, rate limits, method semantics |
| [`07 · Sessions, tokens & CSRF`](skills/specs/07-sessions-tokens-csrf.md) | cookies, cross-site writes, JWT, OAuth state, login redirects |
| [`08 · Files & path traversal`](skills/specs/08-file-handling-and-path-traversal.md) | uploads, serving, traversal payload families, archives |
| [`09 · SSRF & outbound calls`](skills/specs/09-ssrf-and-outbound-calls.md) | user URLs to server fetches, internal targets, redirect chains |
| [`10 · Data exposure & privacy`](skills/specs/10-data-exposure-and-privacy.md) | over-fetching, error leakage, PII, logging, cache tenancy |
| [`11 · Business logic & races`](skills/specs/11-business-logic-and-race-conditions.md) | money & prices, workflow, one-time values, TOCTOU |
| [`12 · Frontend & client-side`](skills/specs/12-frontend-and-client-side.md) | XSS sinks, CSP, postMessage, client storage |
| [`13 · Cryptography`](skills/specs/13-cryptography.md) | password storage, randomness, constant-time compares, key management |
| [`14 · Supply chain`](skills/specs/14-dependencies-and-supply-chain.md) | dependencies with reachability triage, CI/CD, images, lockfile integrity |
| [`15 · Infrastructure & deployment`](skills/specs/15-infrastructure-and-deployment.md) | Dockerfiles, helm values, headers, proxy trust, TLS |
| [`16 · AI & LLM integrations`](skills/specs/16-ai-and-llm-integrations.md) | prompt injection, tool authorization, consent, cost bounds |
| [`17 · Reporting & remediation`](skills/specs/17-reporting-and-remediation.md) | report structure, calibration, re-test protocol |
| [`18 · Memory safety & binary`](skills/specs/18-memory-safety-and-binary.md) | native code, shipped binaries, desktop/mobile/local IPC |

### The rest of the kit

**Phase prompts** · [skills/prompts/](skills/prompts/) · standalone-runnable

| Prompt | What it does |
|---|---|
| [Phase 1 · Recon](skills/prompts/phase-1-recon.md) | map the attack surface, trust model, ledger seed |
| [Phase 2 · Static analysis](skills/prompts/phase-2-static-analysis.md) | tools first, then the line-by-line loop at depth |
| [Phase 3 · Dynamic testing](skills/prompts/phase-3-dynamic-testing.md) | playbooks against authorized environments |
| [Phase 4 · Supply chain & infra](skills/prompts/phase-4-supply-chain-and-infra.md) | dependencies, CI/CD, containers, deploy config |
| [Phase 5 · Report](skills/prompts/phase-5-report.md) | calibration, verification, machine validation, the INDEX |
| [Phase 6 · Remediation](skills/prompts/phase-6-remediation.md) | engineering agents resolve the queue |

**Dynamic-testing playbooks** · [skills/playbooks/](skills/playbooks/)

| Playbook | What it does |
|---|---|
| [Two-account authz](skills/playbooks/two-account-authz.md) | the core cross-tenant attack loop |
| [Injection probes](skills/playbooks/injection-probes.md) | twin-payload SQL / command / SSTI proofs |
| [Session & CSRF probes](skills/playbooks/session-and-csrf-probes.md) | cookies, cross-site writes, JWT tampering, redirects |
| [Race conditions](skills/playbooks/race-conditions.md) | concurrency bursts on check-then-act sites |
| [API discovery & fuzzing](skills/playbooks/api-discovery-and-fuzzing.md) | undocumented routes, type confusion, error differentials |
| [Secrets sweep](skills/playbooks/secrets-sweep.md) | tree, git history, client bundles, image layers |

**Review checklists** · [skills/checklists/](skills/checklists/)

| Checklist | What it does |
|---|---|
| [File review](skills/checklists/file-review.md) | the per-file, line-by-line protocol |
| [Endpoint review](skills/checklists/endpoint-review.md) | the per-endpoint attack matrix |
| [Repo hygiene](skills/checklists/repo-hygiene.md) | repo, git history, CI pipelines |

**Output templates** · [skills/templates/](skills/templates/)

| Template | What it is |
|---|---|
| [Finding](skills/templates/finding.md) | the per-finding work order |
| [Findings index](skills/templates/findings-index.md) | the severity-sorted deliverable queue |
| [Defense catalog](skills/templates/defense-catalog.md) | shared protective-code inventory |
| [Report](skills/templates/report.md) | the engagement deliverable |
| [Coverage ledger](skills/templates/coverage-ledger.md) | every file, depth, status, notes |

**References** · [skills/references/](skills/references/)

| Reference | What it is |
|---|---|
| [Severity & confidence](skills/references/severity-and-confidence.md) | the calibration rubric and the adversarial gate |
| [Standards mapping](skills/references/standards-mapping.md) | OWASP Top 10 / API Top 10 / ASVS / WSTG |
| [Stack guides](skills/references/stack-guides.md) | per-stack routes, sinks, and safe twins |
| [Known traps](skills/references/known-traps.md) | 28 seeded vulnerability shapes - the read-only seed list; your repo's confirmed shapes live in `.security-layer/known-traps.md` |

**Tools** · [skills/tools/](skills/tools/)

| Tool | What it is |
|---|---|
| [Toolchain](skills/tools/toolchain.md) | optional scanners: install, invoke, interpret |
| [Findings validator](skills/tools/validate-findings.cjs) | machine-check findings and INDEX (zero-dependency Node) |

## Installation

### npx skills (recommended)

```bash
npx skills add securitylayerai/skills
```

The CLI detects your agent harnesses and installs into the right directory,
writing a `skills-lock.json` so the install is reproducible and updatable
(`npx skills update`). Works for Claude Code, Cursor, Codex, OpenCode, and
other harnesses the CLI supports.

### Manual install

The skill is just a directory of markdown - copy `skills/` wherever your
harness reads skills (as `security-layer-skills/`):

| Harness | Skill directory |
|---|---|
| Claude Code | `.claude/skills/security-layer-skills/` (project) or `~/.claude/skills/` (global) |
| OpenCode | `.opencode/skills/` or `.agents/skills/` |
| Cursor | `.cursor/skills/` |
| Codex | `~/.codex/skills/` |
| Anything else | any skills directory your tooling reads |

```bash
git clone https://github.com/securitylayerai/skills.git securitylayer-skills
cp -r securitylayer-skills/skills <your-skills-directory>/security-layer-skills/
```

## Quick start

1. Install (above), then from the repo you want reviewed, ask your agent in
   any of these ways - the skill triggers on all of them:
   *"red team this repo"*, *"run a security audit"*, *"pentest this
   codebase"*, *"review our attack surface"*, *"find security holes"*.
2. The first run writes
   `.security-layer/engagements/<slug>/targets.yaml` - fill in the repo
   path, apps, environments, and how much dynamic testing is authorized.
   Add `.security-layer/engagements/` to your `.gitignore` (the skill
   reminds you). Keep `.security-layer/known-traps.md` tracked.
3. Phases run in order. Each is resumable from the ledger; interrupt and
   re-invoke freely - the run picks up where it stopped.
4. The deliverable is `findings/INDEX.md`: a severity-sorted work queue.
   Hand it to your engineering agents - each finding file is self-contained
   (phase 6 is the resolution loop), and every resolved finding adds its
   shape to `.security-layer/known-traps.md` so it never comes back.

## Safety, by design

Static phases are read-only and safe on any checkout. Dynamic testing runs
only against environments you authorize in `targets.yaml`, paces itself by a
noise profile, proves rather than destroys (boolean/time-based proofs, no
destructive payloads, minimum data pulled), and masks secrets everywhere.
Local execution of target code happens only inside an OS-enforced sandbox -
if the controls can't be enforced, target code doesn't run. Full rules:
[`skills/specs/00-methodology.md`](skills/specs/00-methodology.md) § Rules of engagement.

## Standing on the shoulders of giants

The best ideas here are adapted from three open-source projects we admire.
No code was copied - their licenses are theirs, our gratitude is real:

- **[Cloudflare's security-audit-skill](https://github.com/cloudflare/security-audit-skill)** (MIT) - the `needs-validation` record type and source-visibility rule, the coverage critic and independent verification, invocation-denominated budgets with terminal states, the sandbox doctrine, and the idea of machine-validating findings.
- **[deepsec](https://github.com/vercel-labs/deepsec)** from Vercel Labs (Apache-2.0) - the per-repo trust model, safe-twin counter-examples, git-history fix detection, and ownership enrichment.
- **[ARTEX](https://github.com/BaaRai/ARTEX)** (AGPL-3.0) - measured impact with denominators, the adversarial gate, defense catalogs, structured retest statuses, and noise profiles.

If this skill helps you, go star those three.

## Development

The validator has zero-dependency tests (Node 18+). They live outside `skills/`,
so they aren't installed with the skill:

```bash
node --test tests/*.test.cjs
```

## License

[MIT](LICENSE) - fork it, strip it, ship it.
