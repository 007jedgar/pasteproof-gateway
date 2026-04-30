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
  priority: number
}

const DETECTORS: DetectorDef[] = [
  {
    type: 'bearer_token',
    pattern: /\bBearer\s+([A-Za-z0-9\-._~+/]+=*)/g,
    priority: 100,
  },
  {
    type: 'api_key',
    pattern:
      /\b(?:sk-ant-[A-Za-z0-9\-_]{40,}|sk_(?:live|test)_[A-Za-z0-9]{20,}|rk_live_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{55,}|xoxb-[0-9]+-[0-9]+-[A-Za-z0-9]+|xoxp-[0-9]+-[0-9]+-[0-9]+-[A-Za-z0-9]+|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|sk-[A-Za-z0-9]{48})\b/g,
    priority: 90,
  },
  {
    type: 'email',
    pattern: /\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}\b/g,
    priority: 50,
  },
  {
    type: 'ip_address',
    pattern:
      /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
    priority: 50,
  },
  {
    type: 'uuid',
    pattern:
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
    priority: 50,
  },
  {
    type: 'account_id',
    pattern:
      /\b(?:cus|txn|ch|in|sub|pi|pm|acct|payout)_[A-Za-z0-9]{8,}\b/g,
    priority: 50,
  },
  {
    type: 'phone',
    pattern:
      /\b(?:\+1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    priority: 50,
  },
]

export function detect(text: string): Detection[] {
  const candidates: Array<Detection & { priority: number }> = []

  for (const def of DETECTORS) {
    const re = new RegExp(def.pattern.source, def.pattern.flags)
    let m: RegExpExecArray | null
    while ((m = re.exec(text)) !== null) {
      const start = m.index
      const end = start + m[0].length
      candidates.push({ type: def.type, value: m[0], start, end, priority: def.priority })
    }
  }

  return resolveOverlaps(candidates)
    .map(({ priority: _priority, ...detection }) => detection)
    .sort((a, b) => a.start - b.start)
}

function resolveOverlaps(
  detections: Array<Detection & { priority: number }>
): Array<Detection & { priority: number }> {
  const accepted: Array<Detection & { priority: number }> = []
  const sorted = [...detections].sort((a, b) =>
    b.priority - a.priority ||
    (b.end - b.start) - (a.end - a.start) ||
    a.start - b.start
  )

  for (const detection of sorted) {
    if (accepted.some((existing) => overlaps(existing, detection))) continue
    accepted.push(detection)
  }

  return accepted
}

function overlaps(a: Detection, b: Detection): boolean {
  return a.start < b.end && b.start < a.end
}
