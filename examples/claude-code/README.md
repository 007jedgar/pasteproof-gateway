# Using Pasteproof with Claude Code

## Option 1 — CLI (recommended)

```bash
pasteproof claude --profile metabase
```

Starts the gateway if needed, then launches `claude` with `ANTHROPIC_BASE_URL` scoped to that session only. Your global shell is not modified.

## Option 2 — Manual

```bash
# Terminal 1
pasteproof gateway start --profile metabase

# Terminal 2
ANTHROPIC_BASE_URL=http://localhost:8787 claude
```

## Switching profiles

```bash
pasteproof gateway stop
pasteproof claude --profile datadog
```

## Verifying it's working

Paste sensitive data into Claude Code and check the gateway logs:

```json
{
  "timestamp": "2026-04-29T...",
  "provider": "anthropic",
  "model": "claude-sonnet-4-6",
  "entities": { "email": 2, "ip_address": 1, "account_id": 3 },
  "actions": { "tokenized": 6 },
  "latencyMs": 94
}
```

Claude never sees the raw PII — it sees stable synthetic substitutes.
