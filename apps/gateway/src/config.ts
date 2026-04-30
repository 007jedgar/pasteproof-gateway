import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import {
  DEFAULT_POLICY,
  defaultProfile,
  ensureDefaultProfiles,
  normalizeProfile,
  type PolicyConfig,
} from '@pasteproof/core'

export interface GatewayConfig {
  policy: PolicyConfig
  profileName: string
  rehydrate: boolean
  vaultPath: string
  configDir: string
}

export function loadConfig(): GatewayConfig {
  const configDir = process.env.PASTEPROOF_CONFIG_DIR ?? join(homedir(), '.pasteproof')
  const profileName = process.env.PASTEPROOF_PROFILE ?? 'default'
  const rehydrate = process.env.REHYDRATE !== 'false'
  const vaultPath = process.env.VAULT_PATH ?? join(configDir, 'pasteproof.db')
  const profilesDir = join(configDir, 'profiles')

  mkdirSync(profilesDir, { recursive: true, mode: 0o700 })
  ensureDefaultProfiles(profilesDir)

  const profilePath = join(profilesDir, `${profileName}.json`)
  let policy: PolicyConfig = DEFAULT_POLICY

  if (existsSync(profilePath)) {
    const raw = JSON.parse(readFileSync(profilePath, 'utf8'))
    policy = normalizeProfile(raw, profileName).policy
  } else if (defaultProfile(profileName)) {
    policy = defaultProfile(profileName)!.policy
  } else if (profileName !== 'default') {
    console.warn(`Profile "${profileName}" not found, using default policy.`)
  }

  return { policy, profileName, rehydrate, vaultPath, configDir }
}
