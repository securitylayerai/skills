# 08 - File handling and path traversal

**OWASP:** A01:2021 Broken Access Control (path abuse), A04:2021 Insecure Design ·
**ASVS:** V12 · **WSTG:** INPV (path traversal),_BUSL · **Related:** `specs/05`
(archive/deserialization), `specs/12` (SVG → XSS)

The attacker's goal: read a file they shouldn't (`../../etc/passwd`, another tenant's
upload), write where they shouldn't (webroot, config), or make the server execute one.

## Path traversal

Every place a request influences a filesystem path:

- Downloads/exports: `GET /files?name=report.pdf`, `GET /download/<id>/<filename>`,
  attachment serving, PDF/image generation reading a source path.
- Uploads stored under user-influenced names (filename as the storage key).
- Includes/renders: template or partial path from a param (worst: code execution via
  suffix-dependent includes).
- Deletes: cleanup endpoints removing paths from ids/filenames.
- Static file servers configured with user-reachable root or `..`-unsafe resolution.

**Payload families:** `../` runs (also `%2e%2e%2f`, `..%2f`, `%2e%2e/`, `..\\`),
absolute paths, null bytes (older stacks), overlong runs, encoded forms mixed
(double-encode `%252e`), and dotfiles (`.env`, `.git/config` - also a `specs/02`
bridge). Windows: backslashes and drive letters. Each framework resolves differently -
`references/stack-guides.md` notes which helpers are safe (`send_from_directory`-style
vs raw `File.read`).

**Defenses to verify:** canonicalize (realpath) then prefix-check against the intended
root; ids not names as storage keys (server derives the path); allowlisted extensions.

## Uploads

- **Type validation:** content-type from the request is a claim; extension is a claim;
  magic bytes are better; *serving* behavior is what matters (below). Test the
  mismatch: `.php`/`.svg`/`.html` named `.jpg`, and clean files named wrong.
- **Storage:** outside the webroot (or served through a controller that sets headers and
  checks access); filenames server-generated (uuid or id-keyed) or sanitized
  (strip directories, unicode, nulls, double extensions); collision behavior.
- **Serving:** `Content-Disposition: attachment` for dangerous types; correct
  `Content-Type` (a `.svg` served inline executes script - SVG is HTML);
  `X-Content-Type-Options: nosniff` on the serving route; and **access control on
  retrieval** - can tenant B fetch tenant A's upload by guessing/iterating the URL?
  Public, unguessable URLs are a policy; guessable ones with private data are a
  `specs/04` finding.
- **Size and count limits:** per file and per request; otherwise storage DoS and
  decompression bombs (zip bombs, 40k×40k PNGs, deeply nested XML).
- **Archive extraction:** zip-slip (entries containing `../` written outside the
  target), entry count/size caps, symlink members.
- **Processing:** anything that parses uploads (image resizing, document parsing,
  AV scanning) runs the risk of parser exploits; check whether processing happens
  synchronously on request, and with what library (flag EOL parser versions).
- **User-controlled content re-rendered:** HTML exports, "your file rendered" pages,
  SVG previews - the upload round-trips into XSS (`specs/12`).

## How to review (static)

1. Inventory every `open`/`read`/`write`/`delete`/`send_file`/`download`/`move`/
   `copy` that involves a request-derived path or name (stack-guides grep recipes).
2. Trace: request field → path component → resolution → open. Note canonicalization
   or its absence.
3. For upload flows: follow the file through storage, serving, and processing - three
   different vuln classes live on that path.
4. Check the serving routes for tenancy (who can fetch what).

## Probes (dynamic)

- Traversal families on every download/serve endpoint; confirm with a known-content
  file. Save transcripts.
- Upload: wrong-type payloads (renamed extensions, polyglots), SVG with embedded
  script served inline, oversized files (bounded - DoS is proven with a factor, not a
  crash), filename payloads (`../../`, unicode, nulls), then fetch the stored file
  and check headers and access control.
- Archive upload (if supported): zip-slip entry, bomb-lite (nested but small), then
  verify extraction location.

## Evidence to capture

Request/response for each successful traversal (the file's first lines as proof),
served-file headers for upload findings, before/after listing for writes.

## Severity defaults

- Traversal read of arbitrary files (`.env`, keys): **Critical-High**
- Traversal write / webroot write: **Critical**
- Upload leading to stored XSS (SVG/HTML served inline): **High**
- Upload content-type confusion leading to execution (`.php` etc.): **Critical**
- Missing upload size limits: **Medium**
- Fetch another tenant's upload by guessable URL: **High** (`specs/04` overlap)
