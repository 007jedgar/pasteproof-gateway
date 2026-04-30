import { createHash } from 'crypto'
import { detect, type EntityType } from '@pasteproof/detectors'
import { Vault } from '@pasteproof/vault'
import { DEFAULT_POLICY, type PolicyConfig } from './profiles.js'

export interface TokenVault {
  getOrCreate(entityType: string, realValue: string, generate: (attempt: number) => string): string
  resolve(token: string): string | null
}

function syntheticToken(type: EntityType, realValue: string, attempt = 0): string {
  const h = createHash('sha256').update(`${realValue}:${attempt}`).digest('hex')
  switch (type) {
    case 'email':
      return `user_${h.slice(0, 4)}@example.com`
    case 'ip_address': {
      const a = parseInt(h.slice(0, 2), 16) % 254 + 1
      const b = parseInt(h.slice(2, 4), 16) % 254 + 1
      return `10.0.${a}.${b}`
    }
    case 'uuid':
      return `00000000-0000-0000-${h.slice(0, 4)}-${h.slice(4, 16)}`
    case 'account_id': {
      const suffix = h.slice(0, 6).toUpperCase()
      return `customer_${suffix}`
    }
    case 'phone': {
      const n1 = parseInt(h.slice(0, 3), 16) % 900 + 100
      const n2 = parseInt(h.slice(3, 7), 16) % 9000 + 1000
      return `555-${n1}-${n2}`
    }
    default:
      return `[TOKENIZED_${type.toUpperCase()}_${h.slice(0, 6)}]`
  }
}

export interface TokenizeResult {
  text: string
  entities: Partial<Record<EntityType, number>>
  actions: { tokenized: number; blocked: number }
  mappings: Map<string, string>
}

export function tokenizeText(
  text: string,
  vault: TokenVault,
  policy: PolicyConfig = DEFAULT_POLICY
): TokenizeResult {
  const detections = detect(text)
  const entities: Partial<Record<EntityType, number>> = {}
  const actions = { tokenized: 0, blocked: 0 }
  const mappings = new Map<string, string>()

  const sorted = [...detections].sort((a, b) => b.start - a.start)

  let result = text
  for (const d of sorted) {
    const action = policy[d.type] ?? 'tokenize'
    let replacement: string

    if (action === 'block') {
      replacement = `[BLOCKED_${d.type.toUpperCase()}]`
      actions.blocked += 1
    } else {
      replacement = vault.getOrCreate(d.type, d.value, (attempt) =>
        syntheticToken(d.type, d.value, attempt)
      )
      mappings.set(replacement, d.value)
      actions.tokenized += 1
    }

    entities[d.type] = (entities[d.type] ?? 0) + 1
    result = result.slice(0, d.start) + replacement + result.slice(d.end)
  }

  return { text: result, entities, actions, mappings }
}

/**
 * Patterns that match synthetic tokens we generate.
 * Each match is checked against the vault — only resolves if it's a known token.
 */
const SYNTHETIC_TOKEN_PATTERNS: RegExp[] = [
  /\buser_[a-f0-9]{4}@example\.com\b/g,
  /\b10\.0\.\d{1,3}\.\d{1,3}\b/g,
  /\bcustomer_[A-F0-9]{6}\b/g,
  /\b555-\d{3}-\d{4}\b/g,
  /\b00000000-0000-0000-[a-f0-9]{4}-[a-f0-9]{12}\b/g,
]

/**
 * Rehydrate using the in-request mappings first, then fall back to
 * vault lookups for tokens from earlier conversation turns.
 */
export function rehydrateText(
  text: string,
  mappings: Map<string, string>,
  vault?: Pick<TokenVault, 'resolve'>
): string {
  let result = text

  // Current-request tokens (fast path — no vault round-trip needed)
  if (mappings.size > 0) {
    const re = new RegExp([...mappings.keys()].map(escapeRegExp).join('|'), 'g')
    result = result.replace(re, (token) => mappings.get(token) ?? token)
  }

  // Vault fallback — catches tokens from prior turns in multi-turn conversations
  if (vault) {
    for (const pattern of SYNTHETIC_TOKEN_PATTERNS) {
      const re = new RegExp(pattern.source, pattern.flags)
      result = result.replace(re, (candidate) => {
        if (mappings.has(candidate)) return candidate // already handled
        const real = vault.resolve(candidate)
        return real ?? candidate
      })
    }
  }

  return result
}

export { Vault, detect }
export {
  DEFAULT_POLICY,
  DEFAULT_PROFILES,
  POLICY_KEYS,
  defaultProfile,
  ensureDefaultProfiles,
  normalizePolicy,
  normalizeProfile,
  type Policy,
  type PolicyConfig,
  type Profile,
} from './profiles.js'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
