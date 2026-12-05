# 05 - Injection

**OWASP:** A03:2021 Injection · **API Top 10:** API3:2023 Broken Object Property
Level (in part) · **ASVS:** V5 · **WSTG:** INPV ·
**Playbook:** `playbooks/injection-probes.md`

The attacker's goal: turn data into code - in SQL, in a shell, in a template engine, in
a deserializer, in a query language, in the structure of an object.

## The classes and their sinks

### SQL / query language injection
- **Value positions:** user input concatenated into a query string instead of bound to a
  parameter. Per-stack raw-query idioms: `sql.raw(...)`, template-string SQL with
  interpolation, `.where("... #{x}")`, `text(f"...{x}")`, string-built queries.
- **Identifier positions:** column names, table names, aliases, `ORDER BY` / `GROUP BY`
  / sort-direction params taken from the request - must be allowlisted, not escaped.
  A sort param of `id; DROP` or a column param of `foo.bar` (schema-qualified) passes
  naive regexes.
- NoSQL: operator injection (`{"$gt": ""}`, `{"$where": ...}` in Mongo), untyped query
  params parsed straight into query objects; search/param-to-query translation layers.
- ORM escape hatches are where it lives: every `raw`, `exec`, `Arel.sql`,
  `extra()`, `FromSql` is a candidate.

### OS command injection
Sinks per stack (full list in `references/stack-guides.md`): `child_process.exec`,
`system`/backticks/`popen` (Ruby), `os.system`/`subprocess` with `shell=True`,
`Runtime.exec`/`ProcessBuilder`, PHP `exec` family, Go `exec.Command` with
`sh -c` and concatenation. User input in the command string (filenames, ids,
usernames, search terms) is the finding; passing values as separate argv elements is
the defense.

### Template / expression injection (SSTI)
User input inside a template *string* (not values passed to a template):
`render_template_string(user)`, `ERB.new(user).result`, eval-style template engines,
`new Function`, Freemarker/Velocity/Thymeleaf with user templates, email templating
where the user edits the template. Payload families per engine in the playbook
(`${7*7}`, `{{7*7}}`, `<%= 7*7 %>`, `#{7*7}`).

### Prototype pollution / unsafe object merge (JS)
Deep merges (`lodash merge/set`, `Object.assign` chains), `JSON.parse` of request
bodies reaching a merge with `__proto__`/`constructor.prototype` keys; pollute to
escalate (`__proto__.isAdmin = true`) or DoS.

### Deserialization
- Ruby: `Marshal.load`, `YAML.load` (vs `safe_load`), `Oj` in compat modes
- Python: `pickle`, `yaml.load` without SafeLoader
- JS: `JSON.parse` is safe; `serialize-javascript`/`node-serialize` are not
- Java: `ObjectInputStream`, Jackson polymorphic typing (`@JsonTypeInfo` on user
  classes), XStream
- PHP: `unserialize` with user-controlled class names (POP chains)
- Where does user-supplied serialized data arrive? Sessions, caches, signed (but
  user-visible) cookies, webhook payloads stored and later materialized.

### Header / CRLF / log injection
Newlines in user values reaching headers (response splitting), log files (forged log
lines, log injection to hide attacks), emails (header injection through `to`/`subject`).

### CSV / formula injection
Exported CSVs where user data starts with `=`, `+`, `-`, `@` - opens code execution in
spreadsheet apps. Suffix/defang exports that mix user data.

### RegExp DoS (ReDoS)
User-controlled input against catastrophic patterns (nested quantifiers). User input used
*as* the pattern. Check timeouts where the language offers them.

### XXE / parser abuse
XML parsing with external entities enabled; also archive extraction (zip bombs) and
image decoders - see `specs/08` for file handling.

## How to review (static)

1. Inventory the sinks per stack (stack-guides), then grep for them in first-party code.
2. For each sink, trace back to the request field that feeds it. No reachable taint, no
   finding - note it as defended.
3. Check the two positions separately: values (parameterized?) and identifiers
   (allowlisted?).
4. Check every place user data becomes *code-ish*: template strings, `send`/
   `public_send`/`method(user)`, `constantize`/`const_get` on user strings, dynamic
   `require`/`import` of user-named modules, `redirect_to(user)`.
5. Verify the ORM/DB layer: how are queries built? Which helpers escape? Where do raw
   fragments begin?

## Probes (dynamic)

Payload families and procedure in `playbooks/injection-probes.md`. The rules:

- Prefer **boolean-based** and **time-based** proofs (they work everywhere and prove
  without damage). Error-based where the app leaks SQL in errors (itself a `specs/10`
  finding).
- Never use destructive payloads (`DROP`, mass `UPDATE`/`DELETE`) - see rules of
  engagement.
- Automated tools (sqlmap) only with safe flags and on prefixed test data; manual
  confirmation beats tool output. The tool output goes to `tool-output/`, the finding
  cites the manual proof.
- For SSTI and command injection: canary payloads that prove execution without side
  effects (arithmetic, echo of a nonce, DNS/time canaries) before anything stronger.

## Evidence to capture

The request with the payload in place, the response (or timing delta for blind), and the
code path taken (file:line of the sink). For blind/time-based: two requests differing
in one character, with the delta.

## False positives

Parameterized values that merely *look* concatenated; input already validated by a strict
schema (allowlist, typed) before the sink; framework-escaped identifiers; sinks fed only
by internal/config data. Verify the taint path before filing.

## Severity defaults

- SQL injection, command injection, SSTI, deserialization RCE: **Critical**
- Prototype pollution reachable to privilege escalation: **High**; DoS-only: **Medium**
- CSV formula injection: **Medium**
- ReDoS on an unauthenticated endpoint: **Medium**
- Log/CRLF injection: **Low-Medium** (depends what trusts the log/headers)
