import { describe, expect, it } from 'vitest'
import { detect } from './index.js'

describe('detect', () => {
  it('detects common supported entity types', () => {
    const results = detect('Email jane@example.com from 192.168.1.44 about cus_12345678')

    expect(results.map((result) => result.type)).toEqual([
      'email',
      'ip_address',
      'account_id',
    ])
  })

  it('prefers higher priority secret detections over overlapping matches', () => {
    const token = 'Bearer sk-ant-1234567890123456789012345678901234567890'
    const results = detect(token)

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      type: 'bearer_token',
      value: token,
      start: 0,
      end: token.length,
    })
  })
})
