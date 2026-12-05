# 13 - Cryptography

**OWASP:** A02:2021 Cryptographic Failures · **API Top 10:** API8:2023 (in part) ·
**ASVS:** V6 · **WSTG:** CRYP

The attacker's goal: turn "protected" into "readable" - weak storage, weak randomness,
weak comparisons, or a key that's everywhere.

## Password and secret storage

- Passwords: bcrypt / argin2 / scrypt with sane cost. MD5, SHA1, SHA256-without-salt
  or fast-hash-without-work-factor is a finding (offline cracking).
- Fast hashes for other secrets where a KDF is the norm (API keys in storage).
- Salts: per-user, random, stored alongside.
- Migration paths: legacy hashes upgraded on login? Note dead accounts still on the
  old scheme.

## Randomness

- Tokens, ids, nonces, reset codes: from a CSPRNG (`crypto.randomUUID`,
  `SecureRandom`, `secrets`, `crypto/rand`), never `Math.random`, `rand()`,
  `random.random()`, time-seeded.
- **Sequential or guessable identifiers as capability:** password reset *tokens*,
  magic links, session ids, API keys, single-use codes must be unguessable. UUIDv4/v7
  or longer. Sequential ids for records are fine; sequential ids for *authority* are
  not (an incrementing token is enumeration).
- Token length/entropy vs the brute-force rate limit on the endpoint that consumes it.

## Comparisons

- Secrets compared in constant time (`secure_compare`, `timingSafeEqual`,
  `hmac.compare_digest`) - especially webhook HMACs and auth tokens. Regular `==` on
  a remote-supplied secret is a (usually minor) timing oracle; file it where the
  secret is high-value and the oracle is measurable.

## Encryption

- Algorithms/modes: no ECB; no unauthenticated CBC where AEAD (GCM) fits; IV/nonce
  per-message and never reused; key derivation distinct per purpose.
- Key management: where keys live (code > env > KMS/hsm in ascending quality), who
  can read them, rotation, per-environment separation (a staging key that decrypts
  prod data is a finding).
- Encrypted *at rest* claims: verify column/store-level encryption vs just transport.

## Hashing for non-auth purposes

- Integrity checks (webhook bodies, cache keys, dedupe): algorithm appropriate to
  purpose; PII hashed for dedupe must be salted/peppered, or it's a rainbow table.
- Hash ids exposed publicly (`hashids`, obfuscated ids): fine as defense-in-depth;
  never as the only authorization (`specs/04`).

## TLS and transport

- Versions/ciphers (server-side config lives in `specs/15`; here check code):
  certificate verification disabled anywhere (`rejectUnauthorized: false`,
  `InsecureSkipVerify`, `verify_mode: NONE`, `NODE_TLS_REJECT_UNAUTHORIZED=0`) -
  every instance is a MITM hole, especially in service-to-service calls.
- Internal calls that dropped to HTTP because "the network is trusted" - note the
  boundary assumption.

## JWT specifics

- `alg` handling: `none` rejected; explicit algorithm pinning; HS vs RS confusion
  (a public-key token verified as HMAC - the public key *is* the HMAC secret).
- Secrets: length vs brute-force (a short HMAC secret is offline-crackable from any
  captured token - test it), not in the repo (`specs/02` overlap).
- Claims: `exp` enforced; `iss`/`aud` checked; `kid` from the token used safely (no
  path injection through `kid`, no algorithm switching per `kid`).

## How to review (static)

1. Grep the crypto module usage: which functions, which parameters, which keys.
2. Trace each token mint (login, reset, handoff, api key): source of randomness,
   length, storage, expiry, single-use enforcement.
3. Check comparisons of secrets for the constant-time helpers.
4. Read the key/config inventory: every key, its storage, its rotation.
5. For each encryption use: purpose, algorithm, mode, IV, key derivation.

## Probes (dynamic)

- Expired/tampered/alg-swapped tokens (`specs/07` playbook has the procedure).
- Timing on a token endpoint (difficult to measure reliably; prefer static verdict).

## Severity defaults

- Passwords stored with fast/unsalted hashes: **High**
- Tokens from non-CSPRNG or guessable (enumeration possible): **High**
- Cert verification disabled in production code paths: **High**
- Weak JWT secret (offline-crackable): **High**
- Non-constant-time comparison of high-value secrets: **Low-Medium**
- ECB/reused IVs: **Medium**
