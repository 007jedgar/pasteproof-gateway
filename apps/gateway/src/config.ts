import { existsSync, readFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { DEFAULT_POLICY, type PolicyConfig } from '@pasteproof/core'

export interface GatewayConfig {
  policy: PolicyConfig
  profileName: string
  rehydrate: boolean
  vaultPath: string
}

export function loadConfig(): GatewayConfig {
  const profileName = process.env.PASTEPROOF_PROFILE ?? 'default'
  const rehydrate = process.env.REHYDRATE !== 'false'
  const vaultPath = process.env.VAULT_PATH ?? join(homedir(), '.pasteproof', 'pasteproof.db')

  const profilePath = join(homedir(), '.pasteproof', 'profiles', `${profileName}.json`)
  let policy: PolicyConfig = DEFAULT_POLICY

  if (existsSync(profilePath)) {
    const raw = JSON.parse(readFileSync(profilePath, 'utf8')) as { policy?: PolicyConfig }
    if (raw.policy) policy = { ...DEFAULT_POLICY, ...raw.policy }
  } else if (profileName !== 'default') {
    console.warn(`Profile "${profileName}" not found at ${profilePath}, using default policy.`)
  }

  return { policy, profileName, rehydrate, vaultPath }
}
