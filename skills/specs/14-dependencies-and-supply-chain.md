# 14 - Dependencies and supply chain

**OWASP:** A06:2021 Vulnerable and Outdated Components, A08:2021 Software and Data
Integrity Failures · **ASVS:** V1, V10 · **Tools:** `tools/toolchain.md` (osv-scanner
et al.)

The attacker's goal: get their code into your runtime - through a vulnerable dependency,
a typosquat, an install script, or your own CI pipeline.

## Known-vulnerable dependencies

- Run the manifests through a scanner (osv-scanner covers many ecosystems; language
  natives: npm/pnpm audit, bundler-audit, pip-audit, cargo audit, govulncheck -
  full recipes in `tools/toolchain.md`).
- For each hit: is the vulnerable code path *reachable*? A CVE in a transitive dev
  dependency you never call is a note; in an internet-reachable parsing path it's a
  finding. Reachability is a code-reading judgment - record it.
- EOL/unmaintained dependencies on trust boundaries (the XML parser that parses uploads,
  the sanitizer that guards XSS) - flag for upgrade even without a CVE.
- **Patch layer hygiene:** vendored patches / `patch-package` / forked packages:
  read each patch (what does it change? what does it skip?); check that the patch
  still applies to the current version and doesn't silently disable a security default.

## Manifest and lockfile integrity

- Lockfiles present, committed, and honored (`--frozen-lockfile` discipline in CI;
  no `--no-save`/floating ranges in prod builds).
- Ranges wide enough to resolve differently tomorrow (`^` on sensitive packages).
- Typosquats and lookalikes in every manifest: read the dependency *names* character
  by character, especially recently added ones and low-download ones.
- Git deps: SSH URLs, commit pins vs mutable branches (a branch dep is mutable code
  in your build); submodules pinned and reviewed.
- Private-registry deps: scoped correctly; no public fallback (dependency confusion -
  a public package shadowing an internal name).

## Install-time code execution

- Postinstall/preinstall scripts in dependencies (npm lifecycle), gem extension
  builds, setup.py - code that runs on `install`. Note which packages carry scripts;
  the ones that do are the interesting ones.
- Lockfile changes in CI that pull new versions without review; CI caching that
  trusts a poisoned cache.

## CI/CD pipelines (the target's own)

- Workflow triggers: `pull_request_target` with checkout of the PR (untrusted code
  with repo secrets - a classic RCE-in-CI).
- Third-party actions: pinned by commit SHA (not tag), maintainer sane, inputs from
  PRs not interpolated into `run:` blocks unquoted.
- Secrets: scoped per job, not org-wide; not echoed into logs; ephemeral tokens.
- Artifacts: what CI produces (images, packages) and who can publish/overwrite; a
  poisoned artifact path into deploy.

## Build and runtime images

- Base images: pinned digests vs mutable tags; scanner pass (trivy/grype) on the
  built image, not just the manifest.
- Build-time secrets: build args visible in image history; multi-stage separation so
  secrets don't ship in the final layer; SSH agent forwarding vs keys copied into
  layers (forwarding is the good pattern - verify which one it is).
- What runs in the container: unprivileged user; no host mounts that shouldn't be
  there; no `curl | sh` in Dockerfiles.

## How to review (static)

1. Inventory manifests + lockfiles (all ecosystems present).
2. Scanner passes → `tool-output/`; triage reachability for each hit.
3. Read patch layers, git deps, submodules.
4. Name-by-name read of recently changed dependencies in the lockfile diff (git log
  on the lockfile).
5. Read every CI workflow file: triggers, action pins, secret scopes, artifact
  flows.
6. Read the Dockerfiles and build scripts.

## Evidence to capture

Scanner output (raw in `tool-output/`, summary in the finding), the lockfile diff or
workflow file for each finding, image history lines for build-secret findings.

## Severity defaults

- Vulnerable dependency with reachable exploit path: **High** (Critical for
  pre-auth RCE-class)
- CI RCE path (untrusted PR code + secrets): **High**
- Mutable branch/tag dependencies on trust boundaries: **Medium**
- Typosquat/lookalike present: **High** if plausible, **Info** if it's a famous
  name with different scope
- Floating ranges / missing lockfile discipline: **Medium**
- Unreachable CVE: **Info-Low** (note for upgrade hygiene)
