export type EntityType =
  | 'email'
  | 'ip_address'
  | 'phone'
  | 'api_key'
  | 'bearer_token'
  | 'uuid'
  | 'account_id'

export interface Detection {
  type: EntityType
  value: string
  start: number
  end: number
}

interface DetectorDef {
  type: EntityType
  pattern: RegExp
}

const DETECTORS: DetectorDef[] = [
  {
    type: 'bearer_token',
    pattern: /\bBearer\s+([A-Za-z0-9\-._~+/]+=*)/g,
  },
  {
    type: 'api_key',
    pattern:
      /\b(?:sk-ant-[A-Za-z0-9\-_]{40,}|sk_(?:live|test)_[A-Za-z0-9]{20,}|rk_live_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{55,}|xoxb-[0-9]+-[0-9]+-[A-Za-z0-9]+|xoxp-[0-9]+-[0-9]+-[0-9]+-[A-Za-z0-9]+|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|sk-[A-Za-z0-9]{48})\b/g,
  },
  {
    type: 'email',
    pattern: /\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}\b/g,
  },
  {
    type: 'ip_address',
    pattern:
      /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
  },
  {
    type: 'uuid',
    pattern:
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  },
  {
    type: 'account_id',
    pattern:
      /\b(?:cus|txn|ch|in|sub|pi|pm|acct|payout)_[A-Za-z0-9]{8,}\b/g,
  },
  {
    type: 'phone',
    pattern:
      /\b(?:\+1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
  },
]

export function detect(text: string): Detection[] {
  const results: Detection[] = []
  const seen = new Set<string>() // dedupe overlapping matches

  for (const def of DETECTORS) {
    const re = new RegExp(def.pattern.source, def.pattern.flags)
    let m: RegExpExecArray | null
    while ((m = re.exec(text)) !== null) {
      const start = m.index
      const end = start + m[0].length
      const key = `${start}:${end}`
      if (!seen.has(key)) {
        seen.add(key)
        results.push({ type: def.type, value: m[0], start, end })
      }
    }
  }

  return results.sort((a, b) => a.start - b.start)
}
