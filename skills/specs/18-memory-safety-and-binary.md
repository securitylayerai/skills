# 18 - Memory safety, binaries, and local IPC

**OWASP:** A06:2021 (in part) · **CWE:** CWE-120-CWE-787 (memory), CWE-426/427
(path/dependency), CWE-912 · **Related:** `specs/08` (files), `specs/05` (injection)

The attacker's goal: escape the "memory-safe language" assumption - corrupt
memory in native code, abuse an unpacked binary's assumptions, or cross a local
trust boundary (IPC, desktop app, mobile bridge) that web rules don't cover.
Apply this spec when the target contains C/C++/Zig, `unsafe` Rust, native
extensions, shipped binaries, desktop/mobile apps, or local IPC surfaces.

## Memory safety (native code and unsafe blocks)

- **Sinks:** unchecked copies (`strcpy`, `sprintf`, `memcpy` with computed
  lengths), integer overflow before allocation (sizes from user input → heap
  overflow), off-by-one in loops filling buffers, format strings from user
  input (`printf(user)`), use-after-free lifetimes, TOCTOU on `stat`-then-open.
- **Rust `unsafe` blocks:** the safety invariants the safe API promised are now
  yours to prove - check slice indices, raw pointer provenance, and FFI
  boundary lengths. A `safe` wrapper around `unsafe` code is a claim: verify
  the invariant holds for every caller-reachable input.
- **Preconditions rule:** memory findings need attacker-controlled *length,
  count, offset, or format* - not just a dangerous function. A fixed-size
  local buffer with constant input is a note, not a finding.
- **Safe twins:** `strncpy`/`snprintf` with correct bounds, checked
  arithmetic (`checked_add`), `sizeof`-consistent lengths, Rust's safe slice ops.

## Binary review (shipped executables, extensions, firmware)

- **Inventory:** what ships? ELF/PE/Mach-O binaries, `.node`/`.so`/`.dll`
  extensions, WASM, firmware blobs, mobile native libs - in the repo or
  built by CI.
- **Static review without a decompiler:** `strings` (secrets, endpoints,
  debug paths), symbol tables (stripped or not - unstripped = free context),
  imported functions (the API surface: does it import `system`? `exec`?),
  hardening flags from the ELF headers (NX, stack canary, RELRO, PIE -
  `checksec`-style; absent flags are hardening notes, not vulns).
- **With tooling** (optional, heavy): a decompiler pass on exported parse
  entry points; binaries parsing network input are the priority. Unpacked
  archive extraction from user input follows `specs/08` (zip-slip et al).
- **Supply chain:** binaries built where? Reproducible? Signed and verified
  at install? A binary in git with no provenance is a supply-chain note.

## Desktop, mobile, and local IPC

Local trust boundaries web review misses:

- **Desktop apps** (Electron/Tauri/native): IPC handlers reachable from
  rendered content (Electron `ipcMain.handle` trusting renderer data; Tauri
  commands - check the allowlist and what the command can reach), custom
  protocol handlers (`myapp://` - the OS hands it attacker-controllable
  input), node integration flags, deep links driving navigation (open
  redirect → XSS in the app origin), and auto-update signature verification.
- **Mobile bridges**: JS↔native bridges (WebView `addJavascriptInterface`
  style, React Native modules) - verify the native side validates what the
  JS side passes (the webview's origin rules don't protect the bridge);
  intent/deep-link handling; exported components (Android manifest
  `exported="true"` without permission checks); clipboard/keychain misuse.
- **Local IPC**: Unix domain sockets and named pipes with permissive
  filesystem permissions (who can connect? does the protocol authenticate?);
  D-Bus/dbus services with weak policies; local HTTP daemons bound to
  `0.0.0.0` instead of loopback.
- **Rule of thumb:** anything the OS or another local process can invoke is an
  entry point - give it the `checklists/endpoint-review.md` treatment with
  "local principal" instead of "remote caller."

## How to review (static)

1. Grep the native/unsafe surface: `unsafe`, `extern "C"`, `memcpy`,
   `strcpy`, `sprintf`, `printf(` with non-literal first arg, `malloc` with
   computed sizes, `system(`/`exec*` imports in binaries.
2. Inventory what ships as binaries; run `strings`/`nm`/`checksec` on the
   load-bearing ones; flag secrets and debug residue.
3. Walk the local-IPC surface: every IPC handler, protocol handler, exported
   component, bridge, and local listener gets an endpoint row in the ledger
   (local principal as the attacker).
4. Verify preconditions per memory candidate: which length/count/offset does
   the attacker control, and what's the demonstrated corruption?

## Probes (dynamic, sandboxed per `specs/00`)

- Fuzz the parse entry points with bounded iterations (libFuzzer/AFL on a
  harness - inside the sandbox, with limits).
- Deep-link/protocol-handler probes on desktop builds.
- IPC messages with malformed fields from a local low-privilege principal.

## Severity defaults

- Attacker-reachable memory corruption with control over length/offset:
  **High-Critical**
- Native extension parsing network input without bounds: **High**
- Unvalidated JS↔native bridge (script in webview → native action): **High**
- Local IPC without authentication on a multi-user host: **Medium**
- Missing binary hardening flags: **Low** (hardening note)
