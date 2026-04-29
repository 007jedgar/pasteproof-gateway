# Pasteproof LLM Gateway POC

## Goal

Build the smallest useful version of Pasteproof that a company can run locally or in its own network to test whether sensitive data can be tokenized before being sent to Claude, while preserving useful analysis.

The first POC should be an Anthropic-compatible proxy, not MCP middleware. MCP can come later once the core tokenization engine is proven.

## Core Value

Companies want to use Claude on operational data from tools like Metabase, Datadog, support tickets, logs, CSV exports, and internal databases without sending raw PII or secrets to a third-party model provider.

Pasteproof sits between their app and Claude:

```text
Internal tool / Claude Code / script
  -> Pasteproof Gateway
  -> Anthropic Claude API
  -> Pasteproof Gateway
  -> User
```

Pasteproof replaces sensitive values with stable fake values before Claude sees them.

Example:

```text
Original:
Analyze tickets for john@acme.com and Sarah Miller.

Sent to Claude:
Analyze tickets for user_a47f@example.com and Person_3KQ.

Returned locally:
Sarah Miller appears to have repeated billing issues.
```

## Why Gateway First

The gateway path is the fastest to validate because companies only need to change the Anthropic base URL.

```bash
ANTHROPIC_BASE_URL=http://localhost:8787
ANTHROPIC_API_KEY=sk-ant-...
```

MCP middleware is powerful but riskier because Datadog, Metabase, and other MCP servers may return different payload shapes, stream data differently, or require vendor-specific auth behavior. Build MCP support after the gateway works.

## POC Scope

Build only what is needed for a real company trial.

Include:

- Anthropic-compatible `POST /v1/messages` endpoint.
- Non-streaming responses first.
- Text message scanning.
- Stable reversible tokenization.
- SQLite token vault.
- Basic policy config.
- Basic audit log.
- Docker Compose install.
- CLI command to run a protected Claude Code session.

Defer:

- MCP proxying.
- Full admin UI.
- Multi-provider support.
- Enterprise SSO.
- Helm chart.
- Datadog-specific and Metabase-specific adapters.
- Complex document parsing.
- Advanced analytics dashboard.

## Recommended Repo

Start a new repo:

```text
pasteproof-gateway
```

Use a TypeScript monorepo:

```text
pasteproof-gateway/
  apps/
    gateway/
    cli/
  packages/
    core/
    detectors/
    vault/
  examples/
    claude-code/
    node-sdk/
    python-sdk/
  docker-compose.yml
  README.md
```

Keep this separate from Corki. This is infrastructure software with a different buyer, deployment model, and release cycle.

## Technology Choices

Use:

- TypeScript for the gateway, CLI, and shared engine.
- Hono for the HTTP server.
- Node.js runtime for the first POC.
- SQLite for the local token vault.
- Postgres later for team/self-hosted deployments.
- Docker Compose for the first install path.
- `onnxruntime-node` later if you use your existing PII model.
- Regex and deterministic detectors first for speed.

Good first detectors:

- Email addresses.
- Phone numbers.
- IP addresses.
- API keys and bearer tokens.
- UUIDs and account IDs.
- Credit-card-like numbers.
- Person names, if your existing model already handles them well.

## First Architecture

```text
Request comes in
  -> parse Anthropic messages
  -> extract text blocks
  -> detect sensitive values
  -> generate stable fake tokens
  -> save real-to-token mapping in local vault
  -> forward tokenized request to Anthropic
  -> receive Claude response
  -> optionally rehydrate tokens
  -> return response to caller
```

## Tokenization Rules

Do not use `[REDACTED]` for everything. It makes Claude's output less useful.

Prefer stable synthetic values:

```text
john@acme.com       -> user_a47f@example.com
Sarah Miller        -> Person_3KQ
192.168.1.44        -> 10.0.8.21
cus_12345           -> customer_92F
sk_live_abc123      -> [BLOCKED_API_KEY]
```

Some entities should be blocked instead of tokenized:

- API keys.
- Bearer tokens.
- Private keys.
- Passwords.
- Session cookies.

## Config File

Start with a simple YAML or JSON config.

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

## Claude Code Integration

Claude Code CLI supports `ANTHROPIC_BASE_URL`, so users can run:

```bash
pasteproof gateway start --port 8787

export ANTHROPIC_BASE_URL=http://localhost:8787
export ANTHROPIC_API_KEY=sk-ant-...
claude
```

Better UX:

```bash
pasteproof claude --profile metabase
```

That command should:

1. Start the local gateway if needed.
2. Load the `metabase` policy profile.
3. Launch Claude Code with `ANTHROPIC_BASE_URL` set only for that process.
4. Leave the user's global shell unchanged.

## Toggle UX

Users will not want this on for every Claude session. They will want it for sensitive workflows, such as analyzing Metabase query results or Datadog logs.

Provide:

```bash
pasteproof start
pasteproof stop
pasteproof status
pasteproof claude
pasteproof claude --profile metabase
pasteproof claude --profile datadog
```

Avoid requiring users to manually export and unset environment variables.

## Company Trial Install

For a POC, give a company two install options.

### Local Developer Trial

```bash
brew install pasteproof/tap/pasteproof
pasteproof claude --profile metabase
```

### Docker Trial

```bash
docker compose up
```

Then:

```bash
ANTHROPIC_BASE_URL=http://localhost:8787 claude
```

or in an app:

```ts
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: 'http://localhost:8787',
});
```

## First Customer Test Workflow

Ask the company to test one workflow only.

Good first workflows:

- Copy Metabase query results into Claude Code and ask for analysis.
- Paste Datadog logs into Claude and ask for root-cause analysis.
- Summarize support tickets containing emails and names.
- Analyze customer feedback exports.
- Analyze a CSV with customer identifiers.

Ask them to evaluate:

- Did Pasteproof catch the sensitive data?
- Did Claude's analysis remain useful?
- Was latency acceptable?
- Did the audit log provide enough confidence?
- Were any false positives harmful?
- Were any false negatives unacceptable?

## Latency Expectations

The gateway will add some latency.

Expected POC target:

- Small prompt: less than 100 ms extra.
- Medium prompt/log paste: 100-500 ms extra.
- Large CSV/log payload: may be seconds, depending on size.

This is acceptable because Claude responses often take seconds anyway, but the gateway should show timing in logs so buyers can judge the tradeoff.

## Audit Log

Do not store raw PII in audit logs.

Store:

```json
{
  "timestamp": "2026-04-28T00:00:00Z",
  "provider": "anthropic",
  "model": "claude-sonnet",
  "requestId": "req_123",
  "entities": {
    "email": 4,
    "phone": 1,
    "api_key": 1
  },
  "actions": {
    "tokenized": 5,
    "blocked": 1
  },
  "latencyMs": 83
}
```

## Security Requirements For MVP

For the POC, be explicit about what is and is not production ready.

Minimum:

- Vault stays local or inside customer infrastructure.
- Raw sensitive values are not logged.
- API keys are passed through securely.
- Token vault can be deleted.
- Configurable blocklist for secrets.
- Local database file permissions are restricted.

Later:

- Customer-managed encryption keys.
- Postgres vault.
- SSO for admin UI.
- RBAC.
- Tenant separation.
- Tamper-evident audit logs.
- SOC 2 controls.

## Build Order

### Phase 1: Local Proxy

- Create Hono server.
- Implement `POST /v1/messages`.
- Forward request to Anthropic.
- Return response unchanged.

Success: Claude Code or a Node script works through the proxy.

### Phase 2: Tokenization

- Extract text from Anthropic messages.
- Detect emails, phones, IPs, and secrets.
- Replace values with stable fake tokens.
- Save mappings in SQLite.
- Forward tokenized prompt upstream.

Success: Claude never receives obvious PII.

### Phase 3: Rehydration

- Scan Claude response for generated tokens.
- Replace tokens with original values locally.
- Make rehydration configurable.

Success: the user receives useful output without exposing raw data upstream.

### Phase 4: CLI UX

- Add `pasteproof gateway start`.
- Add `pasteproof status`.
- Add `pasteproof claude --profile metabase`.

Success: users can launch a protected Claude Code session without manual env vars.

### Phase 5: Trial Packaging

- Add Dockerfile.
- Add Docker Compose.
- Add sample config.
- Add example Node and Python scripts.
- Add a quickstart README.

Success: a company can try it in under 15 minutes.

## MVP Definition

The MVP is ready for design-partner feedback when a company can:

1. Install Pasteproof locally or via Docker.
2. Point Claude Code or an Anthropic SDK app at it.
3. Run one real sensitive analysis workflow.
4. See what was tokenized.
5. Confirm raw PII did not leave their environment.
6. Decide whether the output is still useful.

## Later: MCP Middleware

After the gateway is validated, build generic MCP proxying.

```text
Claude/Cursor
  -> Pasteproof MCP Proxy
  -> Datadog or Metabase MCP Server
```

Start vendor-agnostic:

- Proxy `tools/list`.
- Proxy `tools/call`.
- Tokenize tool arguments.
- Tokenize tool results.
- Preserve tool schemas.

Then add vendor-specific adapters:

- Datadog log normalizer.
- Metabase table/query result normalizer.
- Zendesk ticket normalizer.
- Slack thread normalizer.

MCP should be the second product surface, not the first POC.

## Open Questions

- Should response rehydration be enabled by default, or should tokenized responses be the safer default?
- Which entity types are most important to the first design partner?
- Does the first design partner use Claude Code, an internal Anthropic SDK app, or a web workflow?
- Does the buyer care more about PII, secrets, compliance logs, or all three?
- Should policies be configured by developers, security, or data platform teams?

## One-Sentence Pitch

Pasteproof is a self-hosted LLM privacy gateway: point Claude traffic at it, and sensitive data is tokenized before it leaves your network while Claude's analysis stays useful.
