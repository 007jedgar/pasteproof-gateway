import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const tempDirs: string[] = []

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllEnvs()
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('gateway state', () => {
  it('uses PASTEPROOF_CONFIG_DIR for state and profile directories', async () => {
    const dir = tempDir()
    vi.stubEnv('PASTEPROOF_CONFIG_DIR', dir)
    const { STATE_DIR, PROFILES_DIR, writeGatewayState } = await import('./state.js')

    writeGatewayState(process.pid, 8787, 'default')

    expect(STATE_DIR).toBe(dir)
    expect(PROFILES_DIR).toBe(join(dir, 'profiles'))
    expect(existsSync(join(dir, 'gateway.pid'))).toBe(true)
  })

  it('clears partial state instead of throwing', async () => {
    const dir = tempDir()
    vi.stubEnv('PASTEPROOF_CONFIG_DIR', dir)
    const { ensureStateDirs, readGatewayState } = await import('./state.js')

    ensureStateDirs()
    writeFileSync(join(dir, 'gateway.pid'), String(process.pid))

    expect(readGatewayState()).toBeNull()
    expect(existsSync(join(dir, 'gateway.pid'))).toBe(false)
  })
})

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'pasteproof-state-test-'))
  tempDirs.push(dir)
  return dir
}
