import {
  tokenizeText,
  rehydrateText,
  type PolicyConfig,
  type TokenizeResult,
} from '@pasteproof/core'
import { Vault } from '@pasteproof/vault'
import { loadConfig } from './config.js'

const config = loadConfig()

let _vault: Vault | null = null

export function vault(): Vault {
  if (!_vault) {
    _vault = new Vault(config.vaultPath)
  }
  return _vault
}

export function closeVault(): void {
  _vault?.close()
  _vault = null
}

type ContentBlock = { type: string; text?: string; [k: string]: unknown }
type Message = { role: string; content: string | ContentBlock[] }

interface AnthropicRequest {
  messages?: Message[]
  system?: string | Array<{ type: string; text?: string }>
  stream?: boolean
  model?: string
}

export interface PipelineResult {
  body: AnthropicRequest
  entities: TokenizeResult['entities']
  actions: TokenizeResult['actions']
  mappings: Map<string, string>
  latencyMs: number
}

export function processRequest(
  requestBody: unknown,
  policy: PolicyConfig = config.policy
): PipelineResult {
  const start = Date.now()
  const v = vault()
  const body = structuredClone(requestBody) as AnthropicRequest
  const allEntities: TokenizeResult['entities'] = {}
  const allActions: TokenizeResult['actions'] = { tokenized: 0, blocked: 0 }
  const allMappings = new Map<string, string>()

  if (typeof body.system === 'string') {
    const result = tokenizeText(body.system, v, policy)
    body.system = result.text
    mergeIn(allEntities, allActions, result, allMappings)
  } else if (Array.isArray(body.system)) {
    for (const block of body.system) {
      if (block.type === 'text' && typeof block.text === 'string') {
        const result = tokenizeText(block.text, v, policy)
        block.text = result.text
        mergeIn(allEntities, allActions, result, allMappings)
      }
    }
  }

  for (const msg of body.messages ?? []) {
    if (typeof msg.content === 'string') {
      const result = tokenizeText(msg.content, v, policy)
      msg.content = result.text
      mergeIn(allEntities, allActions, result, allMappings)
    } else if (Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if (block.type === 'text' && typeof block.text === 'string') {
          const result = tokenizeText(block.text, v, policy)
          block.text = result.text
          mergeIn(allEntities, allActions, result, allMappings)
        }
      }
    }
  }

  return {
    body,
    entities: allEntities,
    actions: allActions,
    mappings: allMappings,
    latencyMs: Date.now() - start,
  }
}

export function processResponse(
  responseText: string,
  mappings: Map<string, string>,
  rehydrate: boolean
): string {
  if (!rehydrate) return responseText
  return rehydrateText(responseText, mappings, vault())
}

export { config }

function mergeIn(
  entities: TokenizeResult['entities'],
  actions: TokenizeResult['actions'],
  result: TokenizeResult,
  mappings: Map<string, string>,
): void {
  for (const [k, v] of Object.entries(result.entities) as [keyof typeof result.entities, number][]) {
    entities[k] = (entities[k] ?? 0) + (v ?? 0)
  }
  actions.tokenized += result.actions.tokenized
  actions.blocked += result.actions.blocked
  result.mappings.forEach((real, token) => mappings.set(token, real))
}
