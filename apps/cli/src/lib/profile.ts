import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { PROFILES_DIR, ensureStateDirs } from './state.js'

export interface Profile {
  name: string
  description?: string
  policy: Record<string, 'tokenize' | 'block'>
}

const DEFAULT_PROFILES: Profile[] = [
  {
    name: 'default',
    description: 'Tokenize PII, block secrets',
    policy: {
      email: 'tokenize',
      phone: 'tokenize',
      ip_address: 'tokenize',
      uuid: 'tokenize',
      account_id: 'tokenize',
      api_key: 'block',
      bearer_token: 'block',
    },
  },
  {
    name: 'metabase',
    description: 'Metabase query result analysis — tokenize customer data',
    policy: {
      email: 'tokenize',
      phone: 'tokenize',
      ip_address: 'tokenize',
      uuid: 'tokenize',
      account_id: 'tokenize',
      api_key: 'block',
      bearer_token: 'block',
    },
  },
  {
    name: 'datadog',
    description: 'Datadog log analysis — tokenize IPs and IDs',
    policy: {
      email: 'tokenize',
      ip_address: 'tokenize',
      uuid: 'tokenize',
      account_id: 'tokenize',
      phone: 'block',
      api_key: 'block',
      bearer_token: 'block',
    },
  },
]

export function ensureDefaultProfiles(): void {
  ensureStateDirs()
  for (const profile of DEFAULT_PROFILES) {
    const path = join(PROFILES_DIR, `${profile.name}.json`)
    if (!existsSync(path)) {
      writeFileSync(path, JSON.stringify(profile, null, 2))
    }
  }
}

export function loadProfile(name: string): Profile {
  const path = join(PROFILES_DIR, `${name}.json`)
  if (!existsSync(path)) {
    throw new Error(`Profile "${name}" not found. Run: pasteproof profile list`)
  }
  return JSON.parse(readFileSync(path, 'utf8')) as Profile
}

export function listProfiles(): Profile[] {
  ensureStateDirs()
  ensureDefaultProfiles()
  return readdirSync(PROFILES_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(PROFILES_DIR, f), 'utf8')) as Profile)
}
