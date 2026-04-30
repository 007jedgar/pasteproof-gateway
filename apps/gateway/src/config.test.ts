import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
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

describe('loadConfig', () => {
  it('loads and normalizes a custom profile from the configured directory', async () => {
    const dir = tempDir()
    vi.stubEnv('PASTEPROOF_CONFIG_DIR', dir)
    vi.stubEnv('PASTEPROOF_PROFILE', 'custom')
    mkdirSync(join(dir, 'profiles'), { recursive: true })
    writeFileSync(
      join(dir, 'profiles', 'custom.json'),
      JSON.stringify({ name: 'custom', policy: { phone: 'block' } })
    )

    const { loadConfig } = await import('./config.js')
    const config = loadConfig()

    expect(config.configDir).toBe(dir)
    expect(config.profileName).toBe('custom')
    expect(config.policy.phone).toBe('block')
    expect(config.policy.email).toBe('tokenize')
  })

  it('rejects invalid profile policy values', async () => {
    const dir = tempDir()
    vi.stubEnv('PASTEPROOF_CONFIG_DIR', dir)
    vi.stubEnv('PASTEPROOF_PROFILE', 'bad')
    mkdirSync(join(dir, 'profiles'), { recursive: true })
    writeFileSync(
      join(dir, 'profiles', 'bad.json'),
      JSON.stringify({ name: 'bad', policy: { email: 'mask' } })
    )

    const { loadConfig } = await import('./config.js')

    expect(() => loadConfig()).toThrow('Invalid policy value')
  })
})

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'pasteproof-config-test-'))
  tempDirs.push(dir)
  return dir
}
