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
    process.on('exit', () => _vault?.close())
  }
  return _vault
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
  const allMappings = new Map<string, string>()

  if (typeof body.system === 'string') {
    const result = tokenizeText(body.system, v, policy)
    body.system = result.text
    mergeIn(allEntities, result.entities, allMappings, result.mappings)
  } else if (Array.isArray(body.system)) {
    for (const block of body.system) {
      if (block.type === 'text' && typeof block.text === 'string') {
        const result = tokenizeText(block.text, v, policy)
        block.text = result.text
        mergeIn(allEntities, result.entities, allMappings, result.mappings)
      }
    }
  }

  for (const msg of body.messages ?? []) {
    if (typeof msg.content === 'string') {
      const result = tokenizeText(msg.content, v, policy)
      msg.content = result.text
      mergeIn(allEntities, result.entities, allMappings, result.mappings)
    } else if (Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if (block.type === 'text' && typeof block.text === 'string') {
          const result = tokenizeText(block.text, v, policy)
          block.text = result.text
          mergeIn(allEntities, result.entities, allMappings, result.mappings)
        }
      }
    }
  }

  return {
    body,
    entities: allEntities,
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
  srcEntities: TokenizeResult['entities'],
  mappings: Map<string, string>,
  srcMappings: Map<string, string>
): void {
  for (const [k, v] of Object.entries(srcEntities) as [keyof typeof srcEntities, number][]) {
    entities[k] = (entities[k] ?? 0) + (v ?? 0)
  }
  srcMappings.forEach((real, token) => mappings.set(token, real))
}
