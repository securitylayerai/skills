// Tests for skills/tools/validate-findings.cjs. Zero dependencies:
//   node --test tests/*.test.cjs
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const VALIDATOR = path.join(__dirname, "..", "skills", "tools", "validate-findings.cjs");
const { parseFrontMatter, validateEngagement } = require(VALIDATOR);

const SECTIONS = `
## Impact - the attack

Tenant A reads tenant B's invoices.

**Measured impact:** 3 of 3 foreign invoice ids returned rows.

## Detailed specification - the flaw
## Steps to reproduce
## Evidence
## Suggested solution
## Verification - acceptance test
## Known-trap shape
`;

function finding(fields, body = SECTIONS) {
  return `# F-001 - title\n\n${fields.trim()}\n${body}`;
}

const GOOD_FIELDS = `
- **Severity:** High
- **Confidence:** Likely
- **Proof basis:** static-unexecuted
- **Retest:** untested
- **Fingerprint:** authz:invoices:unscoped-find
- **Category:** A01:2021 · API1:2023 · CWE-639
- **Spec:** specs/04-authorization-and-tenancy.md § object level
- **Status:** open
- **Recent committers:** alice, bob
`;

function engagement(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "slv-"));
  for (const [name, text] of Object.entries(files)) {
    const p = path.join(dir, name);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
  return dir;
}

test("a well-formed finding validates clean", () => {
  const dir = engagement({
    "findings/F-001.md": finding(GOOD_FIELDS),
    "findings/INDEX.md": "| F-001 | High |\n",
  });
  const r = validateEngagement(dir);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
});

test("wrapped field values don't end the front matter", () => {
  const fm = parseFrontMatter(finding(`
- **Severity:** High
- **Fingerprint:** authz:invoices:unscoped-find
- **Recent committers:** alice,
  bob
- **Category:** A01:2021
- **Spec:** specs/04
- **Status:** open
`));
  assert.equal(fm["Recent committers"], "alice, bob");
  assert.equal(fm.Category, "A01:2021");
  assert.equal(fm.Status, "open");
});

test("multi-line Blockers as sub-bullets satisfy needs-validation", () => {
  const dir = engagement({
    "findings/F-001.md": finding(`
- **Severity:** none
- **Confidence:** needs-validation
- **Proof basis:** source-only
- **Retest:** untested
- **Fingerprint:** proxy:xff-trust
- **Blockers:**
  - whether the CDN overwrites X-Forwarded-For
  - the trusted-proxy list in production
- **Validation plan:** owner reads the CDN header config
- **Category:** A05:2021
- **Spec:** specs/15-infrastructure-and-deployment.md § proxies
- **Status:** open
- **Recent committers:** alice
`),
    "findings/INDEX.md": "F-001\n",
  });
  const r = validateEngagement(dir);
  assert.deepEqual(r.errors, []);
  assert.equal(
    parseFrontMatter(fs.readFileSync(path.join(dir, "findings/F-001.md"), "utf8")).Blockers,
    "- whether the CDN overwrites X-Forwarded-For\n- the trusted-proxy list in production",
  );
});

test("needs-validation without blockers still fails", () => {
  const dir = engagement({
    "findings/F-001.md": finding(`
- **Severity:** none
- **Confidence:** needs-validation
- **Blockers:**
- **Validation plan:** ask the owner
- **Category:** A05:2021
- **Spec:** specs/15
- **Status:** open
`),
    "findings/INDEX.md": "F-001\n",
  });
  assert.ok(validateEngagement(dir).errors.some((e) => e.includes("requires Blockers")));
});

test("Severity none outside needs-validation is an error", () => {
  const dir = engagement({
    "findings/F-001.md": finding(GOOD_FIELDS.replace("Severity:** High", "Severity:** none")),
    "findings/INDEX.md": "F-001\n",
  });
  assert.ok(validateEngagement(dir).errors.some((e) => e.includes('Severity "none"')));
});

test("zero findings with an INDEX is a valid, complete run", () => {
  const dir = engagement({ "findings/INDEX.md": "# Findings\n\n0 open.\n" });
  const r = validateEngagement(dir);
  assert.deepEqual(r.errors, []);
  assert.equal(r.count, 0);
});

test("missing findings/ is an error, not a crash", () => {
  const dir = engagement({ "ledger.md": "x" });
  const out = runCli(dir);
  assert.equal(out.status, 1);
  assert.match(out.stderr, /findings\/ directory missing/);
  assert.doesNotMatch(out.stderr, /ENOENT|at Object\./);
});

test("section checks match headings, not prose mentions", () => {
  const body = SECTIONS.replace("## Steps to reproduce\n", "We skipped the steps to reproduce.\n");
  const dir = engagement({
    "findings/F-001.md": finding(GOOD_FIELDS, body),
    "findings/INDEX.md": "F-001\n",
  });
  assert.ok(validateEngagement(dir).errors.some((e) => e.includes('"## Steps to reproduce"')));
});

test("headings inside code fences don't count", () => {
  const body = SECTIONS.replace("## Known-trap shape\n", "```\n## Known-trap shape\n```\n");
  const dir = engagement({
    "findings/F-001.md": finding(GOOD_FIELDS, body),
    "findings/INDEX.md": "F-001\n",
  });
  assert.ok(validateEngagement(dir).errors.some((e) => e.includes('"## Known-trap shape"')));
});

test("Measured impact must be a labelled line under Impact", () => {
  const body = SECTIONS
    .replace("**Measured impact:** 3 of 3 foreign invoice ids returned rows.", "")
    .replace("## Known-trap shape", "## Known-trap shape\n\nMeasured impact matters.");
  const dir = engagement({
    "findings/F-001.md": finding(GOOD_FIELDS, body),
    "findings/INDEX.md": "F-001\n",
  });
  assert.ok(validateEngagement(dir).warnings.some((w) => w.includes("Measured impact")));
});

test("ids past F-999 are accepted and matched exactly in the INDEX", () => {
  const dir = engagement({
    "findings/F-1000.md": finding(GOOD_FIELDS),
    "findings/F-100.md": finding(GOOD_FIELDS),
    "findings/INDEX.md": "| F-1000 |\n",
  });
  const r = validateEngagement(dir);
  assert.ok(!r.errors.some((e) => e.includes("file name")));
  // F-100 must not be considered listed just because "F-1000" contains it.
  assert.ok(r.errors.includes("INDEX.md: F-100 not listed"));
  assert.ok(!r.errors.some((e) => e.includes("F-1000")));
});

test("INDEX listing an id with no file is an error", () => {
  const dir = engagement({
    "findings/F-001.md": finding(GOOD_FIELDS),
    "findings/INDEX.md": "F-001 F-002\n",
  });
  assert.ok(validateEngagement(dir).errors.includes("INDEX.md lists F-002 with no finding file"));
});

test("the finding template's own example parses", () => {
  const tpl = fs.readFileSync(path.join(__dirname, "..", "skills", "templates", "finding.md"), "utf8");
  const example = tpl.split("```markdown")[1].split("\n```\n")[0];
  const fm = parseFrontMatter(example);
  for (const f of ["Severity", "Confidence", "Fingerprint", "Category", "Spec", "Status", "Recent committers", "Blocks"])
    assert.ok(fm[f], `template field "${f}" should parse`);
});

function runCli(dir) {
  try {
    const stdout = execFileSync(process.execPath, [VALIDATOR, dir], { encoding: "utf8", stdio: "pipe" });
    return { status: 0, stdout, stderr: "" };
  } catch (e) {
    return { status: e.status, stdout: e.stdout, stderr: e.stderr };
  }
}
