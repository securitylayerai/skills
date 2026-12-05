#!/usr/bin/env node
// validate-findings.cjs - machine-check an engagement's findings against the
// suite's own format (templates/finding.md + findings-index.md).
//
//   node tools/validate-findings.cjs <engagement-dir>
//
// Errors fail the run (exit 1); warnings don't. Fields from the original
// format are hard-required; fields added by later adoptions (fingerprint,
// proof basis, retest, measured impact) warn when absent, so findings from
// before an adoption still validate. No dependencies; optional tooling -
// where Node is unavailable, the manual calibration pass still governs.

"use strict";

const fs = require("node:fs");
const path = require("node:path");

const SEVERITIES = new Set(["Critical", "High", "Medium", "Low", "Info", "none"]);
const CONFIDENCE = new Set(["Confirmed", "Likely", "Suspected", "needs-validation"]);
const PROOF = new Set(["executed-live", "executed-lab", "static-unexecuted", "source-only"]);
const RETEST = new Set(["untested", "still-reproducible", "fixed", "cannot-confirm"]);
const STATUS = new Set(["open", "in-progress", "fix-ready", "verified", "accepted-risk", "false-positive"]);
const REQUIRED_FIELDS = ["Severity", "Confidence", "Category", "Spec", "Status"];
const LATER_FIELDS = ["Proof basis", "Retest", "Fingerprint", "Recent committers"];
const REQUIRED_SECTIONS = [
  "## Impact", "## Detailed specification", "## Steps to reproduce",
  "## Suggested solution", "## Verification", "## Known-trap shape",
];
const RANK = { Info: 0, Low: 1, Medium: 2, High: 3, Critical: 4 };

function parseFrontMatter(text) {
  // Front matter is the `- **Field:** value` list at the top of the file.
  const fm = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^- \*\*(.+?):\*\*\s*(.*)$/);
    if (!m) { if (Object.keys(fm).length && !line.startsWith("-")) break; else continue; }
    fm[m[1].trim()] = m[2].trim();
  }
  return fm;
}

function validateFile(file, text, errors, warnings) {
  const rel = path.basename(file);
  if (!/^F-\d{3}\.md$/.test(rel)) errors.push(`${rel}: file name must match F-NNN.md`);
  const fm = parseFrontMatter(text);
  for (const f of REQUIRED_FIELDS) {
    if (!fm[f]) errors.push(`${rel}: missing required field "${f}"`);
  }
  for (const f of LATER_FIELDS) {
    if (!fm[f]) warnings.push(`${rel}: no "${f}" field (added by a later adoption - fill for full format)`);
  }
  if (fm.Severity && !SEVERITIES.has(fm.Severity)) errors.push(`${rel}: bad Severity "${fm.Severity}"`);
  if (fm.Confidence && !CONFIDENCE.has(fm.Confidence)) errors.push(`${rel}: bad Confidence "${fm.Confidence}"`);
  if (fm["Proof basis"] && !PROOF.has(fm["Proof basis"])) errors.push(`${rel}: bad Proof basis "${fm["Proof basis"]}"`);
  if (fm.Retest && !RETEST.has(fm.Retest.replace(/\s*\(.*/, ""))) errors.push(`${rel}: bad Retest "${fm.Retest}"`);
  if (fm.Status && !STATUS.has(fm.Status)) errors.push(`${rel}: bad Status "${fm.Status}"`);
  if (fm.Fingerprint && !/^[A-Za-z0-9][A-Za-z0-9._:/@+-]*$/.test(fm.Fingerprint))
    errors.push(`${rel}: fingerprint must be a stable root-cause key (no line numbers, verdicts, spaces)`);
  if (fm.Confidence === "needs-validation") {
    if (fm.Severity && fm.Severity !== "none")
      errors.push(`${rel}: needs-validation carries no severity (got "${fm.Severity}")`);
    if (!fm.Blockers || !fm["Validation plan"])
      errors.push(`${rel}: needs-validation requires Blockers and a Validation plan`);
  }
  if (fm.Severity === "Critical" && fm.Confidence && !["Confirmed", "Likely"].includes(fm.Confidence))
    errors.push(`${rel}: Critical requires Confirmed or Likely (got "${fm.Confidence}")`);
  if (fm.Confidence === "Suspected" && fm.Severity && RANK[fm.Severity] > RANK.Medium)
    errors.push(`${rel}: Suspected caps at Medium (got "${fm.Severity}")`);
  for (const s of REQUIRED_SECTIONS) {
    if (!text.includes(s)) errors.push(`${rel}: missing section "${s}"`);
  }
  if (!text.includes("Measured impact"))
    warnings.push(`${rel}: no Measured impact paragraph (number + denominator, or why not measurable)`);
  return rel.replace(/\.md$/, "");
}

function main() {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) {
    console.error("usage: node tools/validate-findings.cjs <engagement-dir>");
    process.exit(2);
  }
  const findingsDir = path.join(dir, "findings");
  const errors = [], warnings = [];
  const files = fs.readdirSync(findingsDir).filter((f) => /^F-.*\.md$/.test(f)).sort();
  if (!files.length) errors.push("no F-*.md finding files in findings/");
  const ids = files.map((f) => validateFile(path.join(findingsDir, f), fs.readFileSync(path.join(findingsDir, f), "utf8"), errors, warnings));
  const indexPath = path.join(findingsDir, "INDEX.md");
  if (!fs.existsSync(indexPath)) {
    errors.push("findings/INDEX.md missing");
  } else {
    const index = fs.readFileSync(indexPath, "utf8");
    for (const id of ids) if (!index.includes(id)) errors.push(`INDEX.md: ${id} not listed`);
    const listed = [...index.matchAll(/\bF-\d{3}\b/g)].map((m) => m[0]);
    for (const id of new Set(listed)) if (!ids.includes(id)) errors.push(`INDEX.md lists ${id} with no finding file`);
  }
  for (const w of warnings) console.warn(`warn: ${w}`);
  for (const e of errors) console.error(`error: ${e}`);
  console.log(`validated ${files.length} findings - ${errors.length} error(s), ${warnings.length} warning(s)`);
  if (errors.length) { console.log("state: incomplete (findings failed validation)"); process.exit(1); }
  console.log("state: complete");
}

main();
