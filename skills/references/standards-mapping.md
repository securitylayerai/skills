# Standards mapping

Where this suite's specs map to the standard taxonomies. Use the codes in finding
`Category` fields. Mappings are approximate guides for coverage conversations, not a
substitute for reading the specs.

## OWASP Top 10 (2021)

| OWASP 2021 | Name | Specs |
|---|---|---|
| A01:2021 | Broken Access Control | 04, 06, 07 (CSRF/authz side), 08 (traversal access), 09 (SSRF access), 10 (leaks) |
| A02:2021 | Cryptographic Failures | 02 (secrets), 10 (data exposure), 13 |
| A03:2021 | Injection | 05, 12 (XSS), 08 (parser abuse) |
| A04:2021 | Insecure Design | 11 (logic/races), 16 (agent design) |
| A05:2021 | Security Misconfiguration | 02 (config), 06 (route hygiene), 15 |
| A06:2021 | Vulnerable and Outdated Components | 14 |
| A07:2021 | Identification and Authentication Failures | 03, 07 (sessions/tokens) |
| A08:2021 | Software and Data Integrity Failures | 14 (supply chain), 11 (deserialization side) |
| A09:2021 | Security Logging and Monitoring Failures | 10 (log content) - monitoring itself is out of scope unless observable |
| A10:2021 | Server-Side Request Forgery (SSRF) | 09 |

## OWASP API Security Top 10 (2023)

| API 2023 | Name | Specs |
|---|---|---|
| API1 | Broken Object Level Authorization | 04 |
| API2 | Broken Authentication | 03, 07 |
| API3 | Broken Object Property Level Authorization | 04 (mass assignment/property), 05 (property injection), 10 (over-exposure) |
| API4 | Unrestricted Resource Consumption | 06 (rate limits/limits), 16 (cost) |
| API5 | Broken Function Level Authorization | 04 (function level) |
| API6 | Unrestricted Access to Sensitive Business Flows | 11, 06 (flows) |
| API7 | Server Side Request Forgery | 09 |
| API8 | Security Misconfiguration | 02, 06, 15 |
| API9 | Improper Inventory Management | 01 (recon), 06 (inventory), 14 (versions) |
| API10 | Unsafe Consumption of APIs | 09 (outbound trust), 06 (webhook trust) |

## OWASP ASVS 4.0 (chapters)

| ASVS | Chapter | Specs |
|---|---|---|
| V1 | Architecture and Threat Modeling | 00, 01 |
| V2 | Authentication | 03 |
| V3 | Session Management | 07 |
| V4 | Access Control | 04 |
| V5 | Validation, Encoding, Injection | 05, 08 (files), 12 (client) |
| V6 | Cryptography | 13 |
| V7 | Error Handling and Logging | 10 |
| V8 | Data Protection | 10, 08 |
| V9 | Communications | 15 (TLS), 13 (transport) |
| V10 | Malicious Code | 14 |
| V11 | Business Logic | 11, 16 |
| V12 | Files and Resources | 08 |
| V13 | API and Web Service | 06, 09 |
| V14 | Configuration | 02, 15 |

## WSTG v4.2 (categories)

INFO→01 · CONFIG→15 · IDNT→03 (enumeration) · AUTHN→03 · AUTHZ→04 · SESS→07 ·
INPV→05/08/09 · ERRC→10 · CRYP→13 · BUSL→11 · CLNT→12

## Other frameworks worth citing in reports

- **OWASP Top 10 for LLM Applications** - maps to spec 16 (prompt injection,
  sensitive disclosure, excessive agency, chain of actions).
- **CWE** - use the specific CWE in finding `Category` when it sharpens the fix
  conversation (e.g., CWE-639 IDOR, CWE-79 XSS, CWE-89 SQLi, CWE-22 traversal,
  CWE-918 SSRF, CWE-352 CSRF, CWE-284 access control).

## Coverage conversations

When someone asks "are we OWASP Top 10 compliant?", the honest answer is per-item:
which specs ran, what they found, what's blocked. This table is how that answer gets
assembled without re-litigating the taxonomy.
