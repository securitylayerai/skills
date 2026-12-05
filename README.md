# Redteam — a reusable security review & penetration testing skill suite

An agent-runnable (and human-runnable) harness for deep security review of **any** codebase:
every app, backend, API, route, endpoint, worker, background job, and line of first-party
code — statically, dynamically (when a runtime is authorized), and through the supply chain
and deployment.

Stack-agnostic by design. It works the same on a TypeScript monorepo, a Rails app, a Python
service, a Go binary, a Java shop, or any mix. Nothing in here knows about a specific
product, team, or repo — point it at anything.

## What an engagement produces

One engagement = one target codebase at one point in time. Output lives in
`engagements/<slug>/`:

- `attack-surface.md` — every entry point and trust boundary, inventoried and ranked
- `ledger.md` — the **coverage ledger**: every first-party file and every endpoint, its
  assigned review depth, status, and notes. Nothing is silently skipped; exclusions are
  explicit, with reasons
- `findings/` — the deliverable engineering agents work from:
  - `INDEX.md` — every finding, severity-sorted, with the remediation queue and
    shape rollup (one helper fix resolving five findings beats five PRs)
  - `F-NNN.md` — one **work order** per finding: severity, confidence, impact,
    detailed spec (root cause, code path, every location), numbered steps to
    reproduce, suggested solution, and an acceptance test as the definition of
    resolved
- `evidence/F-NNN/` — HTTP transcripts, payloads, screenshots (secrets masked)
- `tool-output/` — raw scanner output
- `report.md` — the deliverable: executive summary, coverage statement, findings by
  severity, blocked-attacks inventory, remediation roadmap
- updates to `references/known-traps.md` — every confirmed finding adds its **shape**, so
  the same class of hole is never rebuilt

## Quick start

1. **Configure the target.** Copy `config/targets.example.yaml` to
   `engagements/<slug>/targets.yaml` and fill it in: repo path, apps, environments, and how
   much dynamic testing is authorized.
2. **Run the phases in order** (yourself, or tell your coding agent to follow them):

   | Phase | Instructions | Produces |
   |---|---|---|
   | 1 | `prompts/phase-1-recon.md` | attack surface, ledger seed |
   | 2 | `prompts/phase-2-static-analysis.md` | line-by-line findings |
   | 3 | `prompts/phase-3-dynamic-testing.md` | runtime findings + evidence |
   | 4 | `prompts/phase-4-supply-chain-and-infra.md` | dependency/CI/deploy findings |
   | 5 | `prompts/phase-5-report.md` | `report.md`, `findings/INDEX.md`, traps updates |
   | 6 | `prompts/phase-6-remediation.md` | fixed code + verified findings (engineering agents, in the target repo) |

   Phases 1, 2, and 4 are read-only and safe on any checkout. Phase 3 respects the rules of
   engagement in the targets file — see `specs/00-methodology.md` § "Rules of engagement".
   Phase 5 hands over `findings/INDEX.md` as a work queue; phase 6 is how engineering
   agents resolve it — each finding file is self-contained (reproduce → fix → verify).
3. **Feed confirmed findings back** into `references/known-traps.md` (format is inside).

## Installing as a skill

Copy or symlink this directory into your agent's skills directory — for example
`.claude/skills/redteam/` or `.agents/skills/redteam/`, depending on your harness.
`SKILL.md` is the entry point; everything else is referenced from it. The phase prompts
(`prompts/*.md`) each carry their own frontmatter and also work standalone for a single-phase
run.

## Layout

```
redteam/
├── SKILL.md                  # Entry point: modes, phases, dispatch, discipline
├── README.md                # This file
├── config/
│   └── targets.example.yaml  # Per-engagement configuration template
├── prompts/                 # Phase-by-phase run instructions (standalone skills)
│   ├── phase-1-recon.md
│   ├── phase-2-static-analysis.md
│   ├── phase-3-dynamic-testing.md
│   ├── phase-4-supply-chain-and-infra.md
│   ├── phase-5-report.md
│   └── phase-6-remediation.md
├── specs/                   # The knowledge base — one per vulnerability class
│   ├── 00-methodology.md
│   ├── 01-recon-attack-surface.md
│   ├── 02-secrets-and-configuration.md
│   ├── 03-authentication.md
│   ├── 04-authorization-and-tenancy.md
│   ├── 05-injection.md
│   ├── 06-api-and-route-security.md
│   ├── 07-sessions-tokens-csrf.md
│   ├── 08-file-handling-and-path-traversal.md
│   ├── 09-ssrf-and-outbound-calls.md
│   ├── 10-data-exposure-and-privacy.md
│   ├── 11-business-logic-and-race-conditions.md
│   ├── 12-frontend-and-client-side.md
│   ├── 13-cryptography.md
│   ├── 14-dependencies-and-supply-chain.md
│   ├── 15-infrastructure-and-deployment.md
│   ├── 16-ai-and-llm-integrations.md
│   └── 17-reporting-and-remediation.md
├── checklists/              # Tick-list compression of the specs, per review object
│   ├── file-review.md       # per first-party file (line-by-line protocol)
│   ├── endpoint-review.md   # per route/endpoint
│   └── repo-hygiene.md      # repo, git history, CI
├── playbooks/               # Dynamic testing procedures (when a runtime is authorized)
│   ├── two-account-authz.md
│   ├── injection-probes.md
│   ├── session-and-csrf-probes.md
│   ├── race-conditions.md
│   ├── api-discovery-and-fuzzing.md
│   └── secrets-sweep.md
├── templates/               # Output formats
│   ├── finding.md           # the per-finding work order
│   ├── findings-index.md    # the deliverable queue: sorted table, remediation
│   │                       #   order, shape rollup
│   ├── defense-catalog.md   # shared protective-code inventory (built phase 1,
│   │                       #   grown phase 2; no uncited eliminations)
│   ├── report.md
│   └── coverage-ledger.md
├── references/              # Calibration and cross-cutting knowledge
│   ├── severity-and-confidence.md
│   ├── standards-mapping.md # OWASP Top 10 / API Top 10 / ASVS / WSTG
│   ├── stack-guides.md      # per-stack route discovery, sinks, idioms
│   └── known-traps.md      # grows with every confirmed finding
├── tools/
    ├── toolchain.md           # optional scanners: install, invoke, interpret
    └── validate-findings.cjs # machine-check findings + INDEX against the
                              #   format (zero deps; optional where Node
                              #   is unavailable)
```

## Calibration

- Severity and confidence: `references/severity-and-confidence.md`
- Standards mapping (OWASP Top 10 2021, OWASP API Security Top 10 2023, ASVS 4.0, WSTG):
  `references/standards-mapping.md`
- Stack cheat sheets (how to enumerate routes, where the dangerous sinks are, what correct
  authorization looks like in each framework): `references/stack-guides.md`

## Extending

- **New stack** — add a section to `references/stack-guides.md` (routes, sinks, idioms).
- **New vulnerability class** — add `specs/NN-<class>.md`, map it in
  `references/standards-mapping.md`, reference it from `SKILL.md` and the phase prompts.
- **New dynamic procedure** — add `playbooks/<name>.md`.
- **Confirmed finding** — add its shape to `references/known-traps.md`. Rules for that list
  are at the top of the file.

## License

MIT. This suite is intended to be open-sourceable and contains nothing product-specific —
fork it, strip it, rename it, ship it.
