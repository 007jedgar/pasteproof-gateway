import type { Context } from 'hono'
import { processRequest, processResponse, config } from './pipeline.js'

const UPSTREAM = 'https://api.anthropic.com'

const PASSTHROUGH_HEADERS = [
  'x-api-key',
  'authorization',
  'anthropic-version',
  'anthropic-beta',
]

const REHYDRATE = config.rehydrate

export async function proxyMessages(c: Context): Promise<Response> {
  let requestBody: unknown
  try {
    requestBody = await c.req.json()
  } catch {
    return c.json({ type: 'error', error: { type: 'invalid_request_error', message: 'Request body must be valid JSON' } }, 400)
  }

  if (typeof requestBody !== 'object' || requestBody === null || !('messages' in requestBody)) {
    return c.json({ type: 'error', error: { type: 'invalid_request_error', message: 'Missing required field: messages' } }, 400)
  }

  // Streaming not yet supported — tell the client clearly
  if ((requestBody as { stream?: boolean }).stream === true) {
    return c.json({
      type: 'error',
      error: {
        type: 'invalid_request_error',
        message: 'Pasteproof gateway does not yet support streaming responses. Set stream: false.',
      },
    }, 400)
  }

  const requestStart = Date.now()
  const { body: tokenizedBody, entities, mappings, latencyMs: pipelineMs } = processRequest(requestBody)

  const upstreamHeaders = new Headers({ 'content-type': 'application/json' })
  for (const key of PASSTHROUGH_HEADERS) {
    const val = c.req.header(key)
    if (val) upstreamHeaders.set(key, val)
  }

  let upstream: Response
  try {
    upstream = await fetch(`${UPSTREAM}/v1/messages`, {
      method: 'POST',
      headers: upstreamHeaders,
      body: JSON.stringify(tokenizedBody),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return c.json({ type: 'error', error: { type: 'api_error', message: `Upstream unreachable: ${msg}` } }, 502)
  }

  let resJson: unknown
  try {
    resJson = await upstream.json()
  } catch {
    return c.json({ type: 'error', error: { type: 'api_error', message: 'Upstream returned non-JSON response' } }, 502)
  }

  if (upstream.ok && REHYDRATE) {
    const body = resJson as { content?: Array<{ type: string; text?: string }> }
    for (const block of body.content ?? []) {
      if (block.type === 'text' && typeof block.text === 'string') {
        block.text = processResponse(block.text, mappings, true)
      }
    }
  }

  const totalMs = Date.now() - requestStart
  const model = (requestBody as { model?: string }).model ?? 'unknown'
  const tokenized = Object.values(entities).reduce((s, v) => s + (v ?? 0), 0)

  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    provider: 'anthropic',
    model,
    entities,
    actions: { tokenized },
    pipelineMs,
    latencyMs: totalMs,
  }))

  const resHeaders = new Headers({ 'content-type': 'application/json' })
  for (const [key, val] of upstream.headers) {
    if (key !== 'transfer-encoding' && key !== 'connection' && key !== 'content-type') {
      resHeaders.set(key, val)
    }
  }

  return new Response(JSON.stringify(resJson), {
    status: upstream.status,
    headers: resHeaders,
  })
}
