# Local Testing

## 1. Start the gateway

```bash
ANTHROPIC_API_KEY=sk-ant-YOUR-KEY-HERE pnpm dev
```

## 2. Send a test request

Open a second terminal and run:

```bash
curl -s -X POST http://localhost:8787/v1/messages \
  -H "content-type: application/json" \
  -H "x-api-key: YOUR_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -d '{
    "model": "claude-haiku-4-5-20251001",
    "max_tokens": 128,
    "messages": [{"role":"user","content":"Summarize support tickets for john@acme.com at IP 192.168.1.44 (account cus_xK9mP3). What is the likely issue?"}]
  }' | jq .
```

## 3. What to look for

**Gateway log (first terminal)** — PII was intercepted before reaching Claude:

```json
{
  "entities": { "email": 1, "ip_address": 1, "account_id": 1 },
  "actions": { "tokenized": 3, "blocked": 0 },
  "latencyMs": 94
}
```

**curl response** — real values restored in Claude's reply:

```json
{
  "content": [
    { "type": "text", "text": "john@acme.com appears to be experiencing..." }
  ]
}
```

## 4. Test with the CLI

```bash
# Install CLI deps first
pnpm install

# Start gateway with a named profile
apps/cli/node_modules/.bin/tsx apps/cli/src/index.ts gateway start --profile metabase

# Check status
apps/cli/node_modules/.bin/tsx apps/cli/src/index.ts status

# Stop
apps/cli/node_modules/.bin/tsx apps/cli/src/index.ts gateway stop
```

## 5. Run the Node SDK example

```bash
ANTHROPIC_API_KEY=sk-ant-YOUR-KEY-HERE node examples/node-sdk/index.mjs
```
