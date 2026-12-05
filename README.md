<div align="center">

# Security Layer Skills

**Agent-run security review that reads every line — and leaves a work queue your engineers can resolve.**

[![License: MIT](https://img.shields.io/badge/License-MIT-6b34db.svg)](LICENSE)
[![Skills](https://img.shields.io/badge/npx%20skills-install-5865F2.svg)](#installation)

```bash
npx skills add securitylayerai/skills
```

Runs in Claude Code · OpenCode · Cursor · Codex · any agent that reads skills

</div>

---

Security Layer Skills is a full-depth security review and penetration-testing
harness for AI coding agents. Point it at any codebase — any language, any
framework — and it runs a disciplined engagement:

- it **maps the attack surface** (every route, webhook, worker, and trust boundary),
- **reads every first-party file at depth** — or records exactly why it was excluded,
- **probes dynamically** where and only where you authorize it,
- reviews the **supply chain and deployment** (dependencies, CI/CD, containers, config),
- and delivers findings as **self-contained work orders**: severity, proof,
  reproduction steps, a suggested fix, and an acceptance test — a queue an
  engineering agent can resolve one commit at a time.

It is designed to be **honest by construction**: a coverage ledger tracks every
file and endpoint through the run, findings are machine-validated before the
report ships, and the report's coverage statement is computed from the ledger —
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
| 5 Report | calibration, independent verification, machine validation, INDEX queue | — |
| 6 Remediation | engineering agents work the queue: reproduce → fix → acceptance test → `fix(F-NNN): …` | in your repo |

Every phase is resumable from the ledger. A run ends in exactly one of two
states: **complete**, or **incomplete with an exact reason** — never silently.

The engagement workspace lands in your repo (gitignored), never inside the
skill:

```
.security-layer/engagements/<slug>/
├── attack-surface.md        # every entry point and trust boundary, ranked
├── ledger.md                # the coverage ledger — every file, depth, status
├── findings/F-NNN.md        # one work order per finding
├── findings/INDEX.md        # the severity-sorted work queue
└── report.md                # the deliverable
```

## What makes it different

- **Coverage you can check.** Every first-party file is read at its assigned
  depth or excluded with a recorded reason; every endpoint row names its
  authorization check. The ledger is the engagement's memory and the report's
  license. A bundled validator (`tools/validate-findings.cjs`, zero
  dependencies) machine-checks the findings and index before they ship —
  a failing set is an `incomplete` terminal state, not a silent pass.
- **Findings as work orders.** Each finding is written for the engineering
  agent that will fix it: impact with a measured denominator, detailed
  specification with the full code path, numbered reproduction steps, a
  suggested fix at the last trusted decision point, and an acceptance test
  as the definition of resolved. `INDEX.md` is the pickup queue; phase 6 is
  the resolution loop with retest statuses (`fixed` /
  `still-reproducible` / `cannot-confirm`).
- **It learns.** Every confirmed finding adds its *shape* — the rule and the
  check that proves it — to a known-traps list the next engagement checks by
  name. Holes found once are never rebuilt quietly.
- **Precise about uncertainty.** A `needs-validation` record is a complete
  source trace blocked by an unobservable fact (a deployment control, an
  env value, provider behavior): exact blockers, a validation plan, and no
  severity — never a guess presented as a finding.
- **Stack-agnostic, zero-dependency.** ~60 markdown files that work the same
  on a TypeScript monorepo, a Rails app, a Python service, Go, Java, .NET,
  PHP, or a mix — with per-stack route discovery, dangerous sinks, and
  safe-twin pairs. No install beyond the skill itself; the validator is
  optional Node. Nothing phones home.

## What's inside

19 vulnerability-class specs (authorization & tenancy, injection, payments
& races, sessions & CSRF, SSRF, uploads, secrets, crypto, supply chain,
infrastructure, AI/LLM, memory safety & local IPC, …) · 3 review checklists
· 6 dynamic-testing playbooks · 6 phase prompts (standalone-runnable) · 5
output templates (finding work orders, findings index, defense catalog,
report, coverage ledger) · a calibration rubric with severity/confidence rules ·
an OWASP Top 10 / API Top 10 / ASVS / WSTG mapping · 27 seeded known-trap
shapes · the findings validator.

Start at [`skills/SKILL.md`](skills/SKILL.md) — it routes everything.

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

The skill is just a directory of markdown — copy `skills/` wherever your
harness reads skills (as `security-layer-skills/`):

| Harness | Skill directory |
|---|---|
| Claude Code | `.claude/skills/security-layer-skills/` (project) or `~/.claude/skills/` (global) |
| OpenCode | `.opencode/skills/` or `.agents/skills/` |
| Cursor | `.cursor/skills/` |
| Codex | `~/.codex/skills/` |
| Anything else | any skills directory your tooling reads |

```bash
git clone https://github.com/securitylayerai/skills.git
cp -r skills/skills/* <your-skills-directory>/security-layer-skills/
```

## Quick start

1. Install (above), then from the repo you want reviewed, ask your agent in
   any of these ways — the skill triggers on all of them:
   *"red team this repo"*, *"run a security audit"*, *"pentest this
   codebase"*, *"review our attack surface"*, *"find security holes"*.
2. The first run writes
   `.security-layer/engagements/<slug>/targets.yaml` — fill in the repo
   path, apps, environments, and how much dynamic testing is authorized.
   Add `.security-layer/` to your `.gitignore` (the skill reminds you).
3. Phases run in order. Each is resumable from the ledger; interrupt and
   re-invoke freely — the run picks up where it stopped.
4. The deliverable is `findings/INDEX.md`: a severity-sorted work queue.
   Hand it to your engineering agents — each finding file is self-contained
   (phase 6 is the resolution loop), and every resolved finding can add its
   shape to the known-traps list so it never comes back.

## Safety, by design

Static phases are read-only and safe on any checkout. Dynamic testing runs
only against environments you authorize in `targets.yaml`, paces itself by a
noise profile, proves rather than destroys (boolean/time-based proofs, no
destructive payloads, minimum data pulled), and masks secrets everywhere.
Local execution of target code happens only inside an OS-enforced sandbox —
if the controls can't be enforced, target code doesn't run. Full rules:
[`skills/specs/00-methodology.md`](skills/specs/00-methodology.md) § Rules of engagement.

## Standing on the shoulders of giants

The best ideas here are adapted from three open-source projects we admire.
No code was copied — their licenses are theirs, our gratitude is real:

- **[Cloudflare's security-audit-skill](https://github.com/cloudflare/security-audit-skill)** (MIT) — the `needs-validation` record type and source-visibility rule, the coverage critic and independent verification, invocation-denominated budgets with terminal states, the sandbox doctrine, and the idea of machine-validating findings.
- **[ARTEX](https://github.com/BaaRai/ARTEX)** (AGPL-3.0) — measured impact with denominators, the adversarial gate, defense catalogs, structured retest statuses, and noise profiles.
- **[deepsec](https://github.com/vercel-labs/deepsec)** (Apache-2.0, Vercel Labs) — the per-repo trust model, safe-twin counter-examples, git-history fix detection, and ownership enrichment.

If this skill helps you, go star those three.

## License

[MIT](LICENSE) — fork it, strip it, ship it.
