# 09 - SSRF and outbound calls

**OWASP:** A10:2021 SSRF, A08:2021 Software/Data Integrity (in part) · **API Top 10:**
API8:2023 (in part) · **ASVS:** V12, V5 · **WSTG:** INPV (SSRF)

The attacker's goal: make the server fetch a URL of their choosing - into the internal
network, to cloud metadata, to internal admin panels - or send the victim somewhere the
attacker controls.

## Where user input reaches an outbound request

- **Webhook registration:** "send events to this URL" - the URL is stored and fetched
  later, often with no validation at fetch time (validating at registration, then
  trusting forever, still allows DNS/redirect games).
- **Importers/connectors:** "import from URL", avatar/logo by URL, feed readers,
  PDF-from-URL generators, link previews, og-image fetchers.
- **Callbacks:** OAuth providers, payment callbacks - the reverse direction
  (`specs/03`), but verify any server-side fetch of provider-discovered endpoints.
- **Redirect chains:** the first hop is safe; the server follows redirects - does the
  final hop get re-validated?
- **Webhook *consumption* fetching actor-controlled links** in payloads (an image URL
  in a webhook body fetched by the processor).
- **AI/agent tools** that fetch URLs from user or model input (`specs/16` overlap).

## The targets

- **Internal services:** admin panels, databases with HTTP APIs, metrics endpoints,
  service-to-service endpoints that are "internal only" because the network says so -
  the SSRF is the network bypass.
- **Cloud metadata:** `169.254.169.254` (and the modern session-token variants),
  cloud APIs reachable from the instance role. SSRF + metadata read = credential theft.
- **Loopback:** the app's own authenticated routes, reachable unauthenticated via SSRF
  if the fetch carries no auth or a service token the internal route trusts.
- **Non-HTTP schemes** where the client honors them: `file://`, `gopher://`, `dict://`.

## What makes SSRF real

- **Response-based:** the fetched content comes back (importers, previews) - direct
  read of internal data.
- **Blind:** no content returned - prove via canary (a unique URL per test the
  attacker controls), timing, or error differentials (open port vs closed).
- **Bypass families:** IP forms of internal hosts (decimal `2130706433`, octal
  `0177.0.0.1`, short `127.1`), DNS names resolving to internal IPs (including
  public DNS that resolves to private space, and re-resolving: first lookup public,
  redirect target internal - DNS rebinding), redirects to internal (validate before
  *and* after redirects), and IPv6 forms (`[::1]`, `::ffff:127.0.0.1`).
- **Partial-fetch protections:** blocklists of private ranges (bypassable via the
  above), allowlists of hosts (verify the comparison - hostname vs IP, port), scheme
  allowlist.

## The sibling: open redirects

- A `redirect`/`return_to`/`next`/`continue` param not validated as a same-site path.
  Payloads: `%2F%2Fevil.com` (protocol-relative), `%5C%2F` (backslash - browsers
  treat `/` and `\` alike), tab/newline forms (`%09%2F%2F`), `javascript:` (legacy),
  `@` forms (`/@evil.com`), and full URLs where a path was expected.
- **Impact ladder:** phishing (Critical-adjacent in OAuth/login flows - a stolen
  `return_to` in an OAuth popup can strand the session, and tokens in the URL make it
  token theft), CRLF injection into `Location`, and bypassing "trusted link" domains.
- Sanitize at storage *and* at use; a full URL to another host only with a signature.

## How to review (static)

1. Inventory every outbound HTTP client call with user-influenced URL, host, path, or
   port (grep recipes in stack-guides: `fetch(`, `HTTParty`, `requests.get`,
   `axios`, `curl`, `Net::HTTP`, `wget`, `open-uri`).
2. For each: where does the URL come from, when is it validated (registration vs
   fetch), are redirects followed, what auth/headers does the fetch carry, is the
   response rendered or executed?
3. Check the allowlist/blocklist logic against the bypass families.
4. Check every redirect target in auth flows, payments, and emails.

## Probes (dynamic)

- Canary URL per test (unique path per probe - proves which request reached out).
- Internal targets: a known-open local port (the app itself), a closed port
  (differential), metadata endpoints (if cloud and authorized).
- Redirect chain: canary → internal target.
- IP forms and scheme forms on validated-registration flows.
- Open redirects: the payload family on every redirect param; confirm final `Location`
  and, for login flows, where the victim lands.

## Evidence to capture

Canary hit log (which URL, when), the request that triggered it, response behavior
for response-based SSRF (first bytes of internal content), redirect chains as
sequential `Location` headers.

## Severity defaults

- SSRF reaching internal metadata/credentials: **Critical**
- SSRF reaching internal services with privileged effect: **High**
- Response-based internal data read: **High**
- Blind SSRF (proven, limited effect): **Medium**
- Open redirect on an auth/OAuth flow: **Medium-High**; on a general page: **Low**
