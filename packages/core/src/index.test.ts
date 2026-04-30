import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { tokenizeText, rehydrateText, Vault } from './index.js'

const tempDirs: string[] = []

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('tokenizeText', () => {
  it('tokenizes stable values and blocks configured secrets', () => {
    const vault = testVault()

    const first = tokenizeText(
      'Email jane@example.com with key sk-ant-1234567890123456789012345678901234567890',
      vault
    )
    const second = tokenizeText('Email jane@example.com again', vault)

    const emailToken = first.mappings.keys().next().value as string
    expect(first.text).toContain(emailToken)
    expect(first.text).toContain('[BLOCKED_API_KEY]')
    expect(second.text).toContain(emailToken)
    expect(first.entities).toMatchObject({ email: 1, api_key: 1 })

    vault.close()
  })
})

describe('rehydrateText', () => {
  it('rehydrates current request mappings and vault fallback tokens', () => {
    const vault = testVault()
    const currentToken = vault.getOrCreate('email', 'jane@example.com', () => 'user_abcd@example.com')
    const priorToken = vault.getOrCreate('account_id', 'cus_12345678', () => 'customer_ABC123')

    const mappings = new Map([[currentToken, 'jane@example.com']])
    const text = rehydrateText(`${currentToken} owns ${priorToken}`, mappings, vault)

    expect(text).toBe('jane@example.com owns cus_12345678')
    vault.close()
  })
})

function testVault(): Vault {
  const dir = mkdtempSync(join(tmpdir(), 'pasteproof-core-test-'))
  tempDirs.push(dir)
  return new Vault(join(dir, 'vault.db'))
}
