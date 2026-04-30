# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Pasteproof Gateway is a self-hosted Anthropic-compatible proxy that tokenizes sensitive data before forwarding prompts to Claude, then optionally rehydrates tokens in responses before returning them to the caller. Companies point their Anthropic SDK or Claude Code at it by setting `ANTHROPIC_BASE_URL=http://localhost:8787`.

The full design spec lives in `PASTEPROOF_POC.md`.

## Planned Monorepo Structure

```
apps/
  gateway/     # Hono HTTP server — POST /v1/messages proxy
  cli/         # `pasteproof` CLI (start, stop, status, claude --profile)
packages/
  core/        # tokenize/rehydrate pipeline, policy engine
  detectors/   # regex-based PII/secret detectors
  vault/       # SQLite token store (real ↔ synthetic value mapping)
examples/
  claude-code/
  node-sdk/
  python-sdk/
docker-compose.yml
```

## Technology Stack

- **Runtime**: Node.js, TypeScript
- **HTTP server**: Hono
- **Token vault**: SQLite (better-sqlite3 or Bun's built-in), Postgres later
- **Detectors**: regex/deterministic first; `onnxruntime-node` later for name detection
- **Packaging**: Docker Compose for team trials, Homebrew tap for local dev

## Request Pipeline

```
Incoming Anthropic-format request
  → parse messages array, extract text blocks
  → run detectors (email, phone, IP, UUID, API key, bearer token, person name, credit card, account ID)
  → apply policy per entity type: tokenize | block
  → save real→token mapping in vault (SQLite)
  → forward tokenized request to https://api.anthropic.com
  → receive Claude response
  → optionally rehydrate: scan response for tokens, replace with originals
  → return to caller
```

## Tokenization Strategy

Use stable synthetic values — NOT `[REDACTED]` — so Claude's output stays semantically useful. Blocked types (API keys, bearer tokens, private keys, passwords, session cookies) use `[BLOCKED_<TYPE>]`.

```
john@acme.com   → user_a47f@example.com
Sarah Miller    → Person_3KQ
192.168.1.44    → 10.0.8.21
cus_12345       → customer_92F
sk_live_abc123  → [BLOCKED_API_KEY]
```

Token mappings must be stable across requests (same input → same token) within a vault session.

## Config Shape

```yaml
server:
  port: 8787
providers:
  anthropic:
    upstreamUrl: https://api.anthropic.com
    apiKeyEnv: ANTHROPIC_API_KEY
vault:
  type: sqlite
  path: ./pasteproof.db
policies:
  email: tokenize
  phone: tokenize
  ip_address: tokenize
  person_name: tokenize
  account_id: tokenize
  api_key: block
  bearer_token: block
response:
  rehydrate: true
```

## Audit Log Format

Do not store raw PII in audit logs — store entity counts and actions only:

```json
{
  "timestamp": "ISO8601",
  "provider": "anthropic",
  "model": "claude-sonnet",
  "requestId": "req_123",
  "entities": { "email": 4, "phone": 1, "api_key": 1 },
  "actions": { "tokenized": 5, "blocked": 1 },
  "latencyMs": 83
}
```

## Build Phases

1. **Phase 1 — Local Proxy**: Hono server, `POST /v1/messages`, forward to Anthropic unchanged.
2. **Phase 2 — Tokenization**: Detect + replace PII/secrets, store mappings in SQLite.
3. **Phase 3 — Rehydration**: Scan Claude response for tokens, replace with originals (configurable).
4. **Phase 4 — CLI UX**: `pasteproof gateway start`, `pasteproof status`, `pasteproof claude --profile <name>`.
5. **Phase 5 — Trial Packaging**: Dockerfile, Docker Compose, examples, quickstart README.

## CLI UX Intent

`pasteproof claude --profile metabase` should:
1. Start the local gateway if not running.
2. Load the named policy profile.
3. Launch `claude` with `ANTHROPIC_BASE_URL` set only for that subprocess — no global shell mutation.

## Key Design Decisions

- **MCP support is deferred** — gateway first, MCP middleware second.
- **Non-streaming responses first** — streaming adds complexity; validate the core loop first.
- **Vault stays local** — raw sensitive values are never logged; vault file permissions must be restricted.
- **Latency target**: <100 ms overhead for small prompts, 100–500 ms for medium payloads.
