# 12 — Frontend and client-side security

**OWASP:** A03:2021 Injection (XSS) · **API Top 10:** API6:2023 (in part) ·
**ASVS:** V5, V14 · **WSTG:** CLIENT

The attacker's goal: run script in the victim's browser in the app's origin — session
theft, actions as the victim, defacement, crypto-mining — or hijack their tab.

## XSS sinks (DOM and server-rendered)

- React: `dangerouslySetInnerHTML`, direct `innerHTML`/`outerHTML`/`insertAdjacentHTML`
  with tainted values; `document.write`; `href` with `javascript:` from params.
- Vue: `v-html`; Angular: `bypassSecurityTrust*` on tainted values.
- Ruby/ERB: `raw`, `html_safe`, `<%==` — especially on values that were "already JSON"
  (`json_escape(value.to_json)` is the safe form; `.to_json.html_safe` is not).
- Legacy jQuery: `$el.html(user)`, `$(location.hash)` patterns.
- Markdown/rich-text renderers: raw HTML passthrough — sanitize with a configured
  allowlist, not passthrough.
- **Where the data comes from matters more than the sink:** URL params and fragments
  (works without server storage), API responses containing other users' input
  (stored/second-order), webhook/imported content, and **model/LLM output rendered as
  HTML** (`specs/16` — an attacker who controls prompt input controls the DOM).

## Content Security Policy

- Present at all? A missing CSP means any XSS runs unopposed.
- Quality: `unsafe-inline`/`unsafe-eval` (note how much protection actually remains),
  nonce/`strict-dynamic` usage, `object-src 'none'`, frame ancestors.
- Report-only mode that never became enforce mode.

## postMessage and window APIs

- `message` handlers: is `event.origin` validated before acting on `event.data`?
  A handler that accepts any origin and writes/redirects/renders is a finding.
- Senders: `postMessage(data, '*')` leaks to any embedder.
- `window.opener` without `rel="noopener"` (reverse tabnabbing on external links).
- Embedding the app elsewhere (iframe/embed products): what does the embed
  message-based API authorize? `specs/04` applies to every message channel.

## URL and storage

- Client-side open redirect: params driving `window.location`/`router.push` — same
  payload family as `specs/09`, in the browser.
- Client-side routing on fragments/params re-rendered as HTML.
- Tokens in localStorage/sessionStorage: blast radius multiplier for any XSS; note as
  design observation (`specs/07` cross-ref), file when XSS + token storage combine.
- Source maps and debug bundles in production: full source disclosure (informational
  unless secrets are visible in them — then `specs/02`).

## Frame-busting and UI attacks

- Sensitive pages frammable? `X-Frame-Options`/CSP `frame-ancestors` (header side is
  `specs/15`; the clickjacking impact lives here).
- Full-page overlays/indicators spoofable by embed order (UI redressing) — note where
  money or irreversible actions occur in a framable page.

## Dependency-borne DOM risk

- DOM-patching libraries, sanitizers with known bypasses (HTML sanitizers have a CVE
  history — check the sanitizer version in `specs/14`), and widget scripts loaded from
  third-party CDNs (supply-chain: an import is a trust decision).

## How to review (static)

1. Grep the sink families; for each hit, trace the value to its source (param,
   response, storage, model output).
2. Check the CSP header/meta and report-only status.
3. Grep `addEventListener('message'`, `postMessage`, `window.opener`,
  `target="_blank"` without `rel="noopener"`.
4. Check where tokens live in storage, and what an XSS could reach with them.
5. Check rendered rich-text/markdown paths for sanitization.

## Probes (dynamic)

- Param-driven sinks: inject a harmless canary (`alert(document.domain)` or a console
  marker) and prove execution; store evidence as the DOM state + URL.
- postMessage: send messages from an attacker-origin page (a small local HTML file)
  to the embedded app; observe effects.
- CSP: read the header, verify the enforcement mode.

## Severity defaults

- Stored/reflected XSS in an authenticated surface: **High** (Critical if it reaches
  staff/admin surfaces or steals long-lived tokens)
- DOM XSS on a public page: **High**
- postMessage acting on any origin: **Medium–High**
- Missing/weak CSP: **Low–Medium** (as amplifier, not standalone)
- Token in localStorage: **Low** alone; **High** with a live XSS
