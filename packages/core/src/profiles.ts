import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'

export type Policy = 'tokenize' | 'block'

export interface PolicyConfig {
  email?: Policy
  phone?: Policy
  ip_address?: Policy
  api_key?: Policy
  bearer_token?: Policy
  uuid?: Policy
  account_id?: Policy
}

export interface Profile {
  name: string
  description?: string
  policy: PolicyConfig
}

export const POLICY_KEYS = [
  'email',
  'phone',
  'ip_address',
  'api_key',
  'bearer_token',
  'uuid',
  'account_id',
] as const satisfies ReadonlyArray<keyof PolicyConfig>

export const DEFAULT_POLICY: PolicyConfig = {
  email: 'tokenize',
  phone: 'tokenize',
  ip_address: 'tokenize',
  uuid: 'tokenize',
  account_id: 'tokenize',
  api_key: 'block',
  bearer_token: 'block',
}

export const DEFAULT_PROFILES: readonly Profile[] = [
  {
    name: 'default',
    description: 'Tokenize PII, block secrets',
    policy: { ...DEFAULT_POLICY },
  },
  {
    name: 'metabase',
    description: 'Metabase query result analysis - tokenize customer data',
    policy: { ...DEFAULT_POLICY },
  },
  {
    name: 'datadog',
    description: 'Datadog log analysis - tokenize IPs and IDs',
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

const DEFAULT_PROFILE_BY_NAME = new Map(DEFAULT_PROFILES.map((profile) => [profile.name, profile]))

export function defaultProfile(name: string): Profile | undefined {
  return DEFAULT_PROFILE_BY_NAME.get(name)
}

export function ensureDefaultProfiles(profilesDir: string): void {
  mkdirSync(profilesDir, { recursive: true, mode: 0o700 })
  for (const profile of DEFAULT_PROFILES) {
    const path = join(profilesDir, `${profile.name}.json`)
    if (!existsSync(path)) {
      writeFileSync(path, JSON.stringify(profile, null, 2))
    }
  }
}

export function normalizePolicy(input: unknown): PolicyConfig {
  if (!isRecord(input)) {
    throw new Error('Profile policy must be an object')
  }

  const policy: PolicyConfig = { ...DEFAULT_POLICY }
  for (const key of POLICY_KEYS) {
    const value = input[key]
    if (value === undefined) continue
    if (value !== 'tokenize' && value !== 'block') {
      throw new Error(`Invalid policy value for "${key}": expected "tokenize" or "block"`)
    }
    policy[key] = value
  }

  return policy
}

export function normalizeProfile(raw: unknown, fallbackName?: string): Profile {
  if (!isRecord(raw)) {
    throw new Error('Profile must be an object')
  }

  const name = typeof raw.name === 'string' && raw.name.length > 0
    ? raw.name
    : fallbackName
  if (!name) {
    throw new Error('Profile name is required')
  }

  const description = typeof raw.description === 'string' ? raw.description : undefined
  const policy = normalizePolicy(raw.policy ?? {})

  return description ? { name, description, policy } : { name, policy }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
