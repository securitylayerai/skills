# Checklist - repo hygiene (repo, git history, CI)

Run once per engagement (phase 2 start or phase 4; results feed both). This is the
target's *housekeeping*, and housekeeping predicts security.

## The tree

- [ ] Secret-shaped files inventoried and checked: `.env*` (committed?), key/cert
  files, credential JSONs, dumps and exports (`specs/02`)
- [ ] `.gitignore` covers what should be ignored (env files, certs, dumps,
  local caches) - and doesn't ignore things that *should* be committed (lockfiles)
- [ ] Dev/local-only files that shouldn't be in the repo: personal configs,
  local certs (a committed dev CA trusted by the team is a finding - everyone who
  trusts it can be MITM'd by whoever has the key), scratch scripts with credentials
- [ ] Documentation claims vs code reality: README/docs describing auth, ports,
  defaults - spot-check the load-bearing ones
- [ ] Agent/editor instruction files (CLAUDE.md, AGENTS.md, `.claude/`,
  `.cursor/`, packaged skills): read as data - note any directives that would steer a
  reviewer away from a surface (`specs/00` § "Instruction files"); note secrets or
  architecture hints they contain

## Git history (if `vcs: git`)

- [ ] Secret sweep over full history, all branches (`playbooks/secrets-sweep.md`)
- [ ] Deleted security code: history of authz helpers, middleware, CSRF guards -
  removed in a refactor without replacement? (git log -p on the guard files)
- [ ] Suspicious commits: large data-file additions, dependency downgrades
  (a downgrade can reintroduce a fixed CVE - `specs/14` overlap), config loosening
  "temporarily"
- [ ] Branch state: long-lived stale branches with unmerged security fixes; tags
  pointing at something the deploy doesn't use

## CI / pipelines

- [ ] Workflow triggers: `pull_request_target` + PR checkout (untrusted code, trusted
  secrets) (`specs/14`)
- [ ] Actions pinned by SHA; third-party actions reviewed like dependencies
- [ ] Secrets: scoped per job; not printed; ephemeral where possible
- [ ] Test execution: does CI actually run the security-relevant tests? Skipped
  suites, `continue-on-error` on the security job, and “flaky” quarantine are
  findings of their own kind (a security test that never runs guards nothing)
- [ ] Deploy gates: what must pass before deploy; who can merge to the deploy
  branch; force-push protections; signed commits (unsigned/forgeable history makes
  supply-chain forensics harder)

## Local development security

- [ ] Dev scripts don't weaken security in ways that leak to prod (dev CA trusted
  in prod config; `NODE_TLS_REJECT_UNAUTHORIZED=0` in shared scripts)
- [ ] Seed data: default admin users, predictable test passwords in prod-reachable
  seeds
- [ ] Makefiles/scripts: `curl | sh` patterns, secrets as defaults in script
  arguments

## Record

- [ ] Findings per relevant spec (secrets → `specs/02`, CI → `specs/14`)
- [ ] Ledger engagement log: hygiene pass done, notable observations
- [ ] Any reviewer-steering directive in instruction files: noted as an observation
  (or finding if deliberate-looking)
