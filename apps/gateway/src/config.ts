import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { DEFAULT_POLICY, type PolicyConfig } from '@pasteproof/core'

const DEFAULT_PROFILES: Record<string, PolicyConfig> = {
  default: { ...DEFAULT_POLICY },
  metabase: { ...DEFAULT_POLICY },
  datadog: {
    email: 'tokenize',
    ip_address: 'tokenize',
    uuid: 'tokenize',
    account_id: 'tokenize',
    phone: 'block',
    api_key: 'block',
    bearer_token: 'block',
  },
}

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

  mkdirSync(join(configDir, 'profiles'), { recursive: true })
  seedDefaultProfiles(configDir)

  const profilePath = join(configDir, 'profiles', `${profileName}.json`)
  let policy: PolicyConfig = DEFAULT_POLICY

  if (existsSync(profilePath)) {
    const raw = JSON.parse(readFileSync(profilePath, 'utf8')) as { policy?: PolicyConfig }
    if (raw.policy) policy = { ...DEFAULT_POLICY, ...raw.policy }
  } else if (DEFAULT_PROFILES[profileName]) {
    policy = DEFAULT_PROFILES[profileName]
  } else if (profileName !== 'default') {
    console.warn(`Profile "${profileName}" not found, using default policy.`)
  }

  return { policy, profileName, rehydrate, vaultPath, configDir }
}

function seedDefaultProfiles(configDir: string): void {
  for (const [name, policy] of Object.entries(DEFAULT_PROFILES)) {
    const path = join(configDir, 'profiles', `${name}.json`)
    if (!existsSync(path)) {
      writeFileSync(path, JSON.stringify({ name, policy }, null, 2))
    }
  }
}
