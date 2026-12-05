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
//
// A run with zero findings is valid: it still writes findings/INDEX.md.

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
// Required `##` headings, matched as the start of a heading line (the template
// adds a suffix, e.g. "## Impact - the attack").
const REQUIRED_SECTIONS = [
  "Impact", "Detailed specification", "Steps to reproduce",
  "Suggested solution", "Verification", "Known-trap shape",
];
const RANK = { Info: 0, Low: 1, Medium: 2, High: 3, Critical: 4 };
const ID_RE = /\bF-\d{3,}\b/g;
const FILE_RE = /^F-\d{3,}\.md$/;
const FIELD_RE = /^- \*\*(.+?):\*\*\s*(.*)$/;

// Front matter is the `- **Field:** value` list at the top of the file. A field
// may wrap: indented continuation lines are joined to it, and indented
// sub-bullets (`  - item`) are kept as one item per line. The block ends at the
// first heading, or at the first unindented line that isn't a field, once a
// field has been seen. Blank lines inside the block are skipped.
function parseFrontMatter(text) {
  const fm = {};
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(FIELD_RE);
    if (m) {
      current = m[1].trim();
      fm[current] = m[2].trim();
      continue;
    }
    if (!current) continue; // title and preamble before the first field
    if (/^#/.test(line)) break;
    if (line.trim() === "") continue;
    if (!/^\s/.test(line)) break; // unindented prose ends the block
    const cont = line.trim();
    if (/^[-*] /.test(cont)) {
      fm[current] = fm[current] ? `${fm[current]}\n${cont}` : cont;
    } else {
      fm[current] = fm[current] ? `${fm[current]} ${cont}` : cont;
    }
  }
  return fm;
}

// Returns the `##` headings in order, plus the body text under each. Lines in
// fenced code blocks (evidence, payloads) are body text, never headings.
function sections(text) {
  const out = [];
  let cur = null;
  let fenced = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const h = !fenced && line.match(/^##\s+(.+?)\s*$/);
    if (h) { cur = { title: h[1], body: "" }; out.push(cur); continue; }
    if (cur) cur.body += `${line}\n`;
  }
  return out;
}

function hasSection(secs, name) {
  return secs.find((s) => s.title === name || s.title.startsWith(`${name} `));
}

function validateFile(rel, text, errors, warnings) {
  if (!FILE_RE.test(rel)) errors.push(`${rel}: file name must match F-NNN.md`);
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
  } else if (fm.Severity === "none") {
    errors.push(`${rel}: Severity "none" is only for needs-validation records`);
  }
  if (fm.Severity === "Critical" && fm.Confidence && !["Confirmed", "Likely"].includes(fm.Confidence))
    errors.push(`${rel}: Critical requires Confirmed or Likely (got "${fm.Confidence}")`);
  if (fm.Confidence === "Suspected" && fm.Severity && RANK[fm.Severity] > RANK.Medium)
    errors.push(`${rel}: Suspected caps at Medium (got "${fm.Severity}")`);

  const secs = sections(text);
  for (const s of REQUIRED_SECTIONS) {
    if (!hasSection(secs, s)) errors.push(`${rel}: missing section "## ${s}"`);
  }
  const impact = hasSection(secs, "Impact");
  if (!impact || !/\*\*Measured impact:\*\*\s*\S/.test(impact.body))
    warnings.push(`${rel}: no **Measured impact:** line under ## Impact (number + denominator, or why not measurable)`);
  return rel.replace(/\.md$/, "");
}

function validateEngagement(dir) {
  const errors = [], warnings = [];
  const findingsDir = path.join(dir, "findings");
  if (!fs.existsSync(findingsDir) || !fs.statSync(findingsDir).isDirectory()) {
    errors.push("findings/ directory missing (a run with zero findings still writes findings/INDEX.md)");
    return { errors, warnings, count: 0 };
  }
  const files = fs.readdirSync(findingsDir).filter((f) => /^F-.*\.md$/.test(f)).sort();
  const ids = files.map((f) => validateFile(f, fs.readFileSync(path.join(findingsDir, f), "utf8"), errors, warnings));

  const seen = new Set(ids);

  const indexPath = path.join(findingsDir, "INDEX.md");
  if (!fs.existsSync(indexPath)) {
    errors.push("findings/INDEX.md missing");
  } else {
    const listed = new Set([...fs.readFileSync(indexPath, "utf8").matchAll(ID_RE)].map((m) => m[0]));
    for (const id of ids) if (!listed.has(id)) errors.push(`INDEX.md: ${id} not listed`);
    for (const id of listed) if (!seen.has(id)) errors.push(`INDEX.md lists ${id} with no finding file`);
  }
  return { errors, warnings, count: files.length };
}

function main() {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) {
    console.error("usage: node tools/validate-findings.cjs <engagement-dir>");
    process.exit(2);
  }
  const { errors, warnings, count } = validateEngagement(dir);
  for (const w of warnings) console.warn(`warn: ${w}`);
  for (const e of errors) console.error(`error: ${e}`);
  console.log(`validated ${count} findings - ${errors.length} error(s), ${warnings.length} warning(s)`);
  if (errors.length) { console.log("state: incomplete (findings failed validation)"); process.exit(1); }
  console.log("state: complete");
}

if (require.main === module) main();

module.exports = { parseFrontMatter, validateFile, validateEngagement };
