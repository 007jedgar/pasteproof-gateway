import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { Vault } from './index.js'

const tempDirs: string[] = []

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('Vault', () => {
  it('stores stable mappings and resolves tokens', () => {
    const vault = testVault()

    const first = vault.getOrCreate('email', 'jane@example.com', () => 'user_abcd@example.com')
    const second = vault.getOrCreate('email', 'jane@example.com', () => 'user_wxyz@example.com')

    expect(first).toBe('user_abcd@example.com')
    expect(second).toBe(first)
    expect(vault.resolve(first)).toBe('jane@example.com')

    vault.close()
  })
})

function testVault(): Vault {
  const dir = mkdtempSync(join(tmpdir(), 'pasteproof-vault-test-'))
  tempDirs.push(dir)
  return new Vault(join(dir, 'vault.db'))
}
