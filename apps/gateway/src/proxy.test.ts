import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const originalFetch = globalThis.fetch
const tempDirs: string[] = []

beforeEach(() => {
  vi.resetModules()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  const dir = mkdtempSync(join(tmpdir(), 'pasteproof-proxy-test-'))
  tempDirs.push(dir)
  vi.stubEnv('PASTEPROOF_CONFIG_DIR', dir)
  vi.stubEnv('VAULT_PATH', join(dir, 'vault.db'))
})

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('proxyMessages', () => {
  it('rejects invalid JSON', async () => {
    const response = await request('{')

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: { type: 'invalid_request_error' },
    })
  })

  it('rejects streaming requests', async () => {
    const response = await request({ model: 'claude', stream: true, messages: [] })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: { message: expect.stringContaining('streaming') },
    })
  })

  it('passes Anthropic headers upstream and returns JSON response', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ content: [{ type: 'text', text: 'ok' }] }), {
        status: 200,
        headers: { 'request-id': 'req_123' },
      })
    )
    globalThis.fetch = fetchMock as typeof fetch

    const response = await request({
      model: 'claude',
      messages: [{ role: 'user', content: 'hello jane@example.com' }],
    }, { 'x-api-key': 'test-key', 'anthropic-version': '2023-06-01' })

    expect(response.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/v1/messages'), expect.objectContaining({
      method: 'POST',
      headers: expect.any(Headers),
    }))
    expect(fetchMock.mock.calls[0]).toBeDefined()
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const headers = init.headers as Headers
    expect(headers.get('x-api-key')).toBe('test-key')
    expect(headers.get('anthropic-version')).toBe('2023-06-01')
  })
})

async function request(body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  const { proxyMessages } = await import('./proxy.js')
  const app = new Hono()
  app.post('/v1/messages', proxyMessages)

  return app.request('/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}
