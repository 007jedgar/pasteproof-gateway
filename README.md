# Pasteproof Gateway

Self-hosted LLM privacy gateway: point Claude traffic at it, and sensitive data is tokenized before it leaves your network while Claude's analysis stays useful.

```
Your app / Claude Code
  → Pasteproof Gateway        (tokenizes PII, blocks secrets)
  → Anthropic API             (Claude sees synthetic values only)
  → Pasteproof Gateway        (rehydrates response)
  → You                       (real values restored)
```

**Example:**

| Before gateway | After gateway (sent to Claude) |
|---|---|
| `john@acme.com` | `user_4b2d@example.com` |
| `192.168.1.44` | `10.0.99.159` |
| `cus_xK9mP3` | `customer_78215C` |
| `sk_live_abc123` | `[BLOCKED_API_KEY]` |

Claude's analysis references the synthetic values. The gateway swaps them back before returning the response to you.

---

## Quickstart — Docker (< 5 min)

```bash
git clone https://github.com/you/pasteproof-gateway
cd pasteproof-gateway

# Add your Anthropic key
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env

docker compose up -d
```

Then point any Anthropic SDK or Claude Code at it:

```bash
ANTHROPIC_BASE_URL=http://localhost:8787 claude
```

Or in code:

```ts
import Anthropic from '@anthropic-ai/sdk'
const client = new Anthropic({ baseURL: 'http://localhost:8787' })
```

---

## Quickstart — Local (dev)

**Prerequisites:** Node.js 22+, pnpm 10+

```bash
git clone https://github.com/you/pasteproof-gateway
cd pasteproof-gateway
pnpm install

# Install the CLI globally
pnpm --filter @pasteproof/cli build
npm install -g ./apps/cli

# Start a protected Claude Code session
pasteproof claude --profile metabase
```

---

## What gets detected

| Entity | Default action | Example |
|---|---|---|
| Email | tokenize | `user_4b2d@example.com` |
| IP address | tokenize | `10.0.99.159` |
| Phone | tokenize | `555-412-7823` |
| UUID | tokenize | `00000000-0000-0000-a3f1-...` |
| Account ID (Stripe, etc.) | tokenize | `customer_78215C` |
| API key | **block** | `[BLOCKED_API_KEY]` |
| Bearer token | **block** | `[BLOCKED_BEARER_TOKEN]` |

---

## Profiles

Profiles live in `~/.pasteproof/profiles/` (local) or `/data/profiles/` (Docker).
Set `PASTEPROOF_CONFIG_DIR` to use a different local config directory for both
the gateway and CLI state.

```bash
pasteproof profile list
pasteproof profile show metabase
```

Custom profile — create `~/.pasteproof/profiles/myprofile.json`:

```json
{
  "name": "myprofile",
  "description": "Custom policy",
  "policy": {
    "email": "tokenize",
    "ip_address": "block",
    "api_key": "block",
    "bearer_token": "block"
  }
}
```

Then: `pasteproof claude --profile myprofile`

---

## CLI reference

```
pasteproof gateway start [--port 8787] [--profile default] [--foreground]
pasteproof gateway stop
pasteproof gateway status
pasteproof status                     # shorthand
pasteproof claude [--profile <name>]  # auto-starts gateway
pasteproof profile list
pasteproof profile show <name>
```

---

## Audit log

The gateway writes one JSON line per request to stdout (no raw PII stored):

```json
{
  "timestamp": "2026-04-29T12:00:00.000Z",
  "provider": "anthropic",
  "model": "claude-sonnet-4-6",
  "entities": { "email": 2, "ip_address": 1, "account_id": 1 },
  "actions": { "tokenized": 4 },
  "pipelineMs": 3,
  "latencyMs": 87
}
```

Collect with: `docker compose logs -f gateway | grep '^{' | jq .`

---

## Security notes (POC)

- Vault (SQLite) stored at `~/.pasteproof/pasteproof.db` with `0600` permissions
- Raw sensitive values are never written to logs
- API keys pass through to Anthropic; the gateway does not store them
- This is a design-partner POC — not yet SOC 2 certified

---

## Build phases

| Phase | Status |
|---|---|
| 1 — Local proxy (transparent forward) | ✅ |
| 2 — Tokenization (detect + replace + vault) | ✅ |
| 3 — Rehydration (multi-turn, vault fallback) | ✅ |
| 4 — CLI UX (`pasteproof claude --profile`) | ✅ |
| 5 — Trial packaging (Docker, examples) | ✅ |
| 6 — Streaming support | planned |
| 7 — MCP middleware | planned |
| 8 — Admin UI + audit dashboard | planned |

---

## 📄 License

Business Source License 1.1 — free for individual, non-commercial use. Converts to Apache 2.0 on January 1, 2030.

Commercial use (team deployments, SaaS, internal corporate) requires a commercial license. See [LICENSE.md](./LICENSE.md) for full terms.

