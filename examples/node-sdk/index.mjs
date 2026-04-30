/**
 * Pasteproof + Anthropic Node SDK example
 *
 * Run:
 *   ANTHROPIC_API_KEY=sk-ant-... node examples/node-sdk/index.mjs
 *
 * With gateway running on localhost:8787
 */

import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: process.env.ANTHROPIC_BASE_URL ?? 'http://localhost:8787',
})

const sensitiveData = `
Customer report for john.smith@acme.com (cus_xK9mP3qLv2):
  - IP: 192.168.44.10
  - Phone: 415-555-0182
  - Issue: billing failure on invoice inv_00000abc123

Please summarize the issue and suggest a resolution.
`.trim()

console.log('Sending (sensitive data will be tokenized):')
console.log(sensitiveData)
console.log('\n' + '─'.repeat(60) + '\n')

const response = await client.messages.create({
  model: 'claude-haiku-4-5-20251001',
  max_tokens: 512,
  messages: [{ role: 'user', content: sensitiveData }],
})

console.log('Response (tokens rehydrated to real values):')
console.log(response.content[0].text)
