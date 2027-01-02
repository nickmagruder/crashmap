import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { checkRateLimit, getClientIp, MAX_CLIENTS } from '@/lib/rate-limit'

const from = (headers: Record<string, string>) =>
  getClientIp(new NextRequest('http://localhost:3000/api/graphql', { headers }))

describe('getClientIp', () => {
  it('prefers the address Cloudflare reports', () => {
    expect(
      from({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.1, 10.0.0.1' })
    ).toBe('203.0.113.7')
  })

  it('otherwise takes the entry the nearest proxy appended', () => {
    expect(from({ 'x-forwarded-for': '2001:db8::5, 198.51.100.1' })).toBe('198.51.100.1')
  })

  it.each([
    ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2::/64'],
    ['2001:0DB8:0001:0002::5', '2001:db8:1:2::/64'],
    ['2001:db8::5', '2001:db8:0:0::/64'],
    ['::ffff:203.0.113.7', '203.0.113.7'],
  ])('counts %s as %s', (address, key) => {
    expect(from({ 'cf-connecting-ip': address })).toBe(key)
  })

  it.each<[string, Record<string, string>]>([
    ['no header', {}],
    ['a value that is not an address', { 'x-forwarded-for': 'anything' }],
  ])('uses one shared address for %s', (_name, headers) => {
    expect(from(headers)).toBe('127.0.0.1')
  })
})

describe('checkRateLimit', () => {
  it('allows the given number of requests a minute, then answers 429', () => {
    expect(checkRateLimit('a', 2)).toBeNull()
    expect(checkRateLimit('a', 2)).toBeNull()
    expect(checkRateLimit('a', 2)?.status).toBe(429)
  })

  it('forgets the least recently seen client once the store is full', () => {
    expect(checkRateLimit('first', 1)).toBeNull()
    expect(checkRateLimit('kept', 1)).toBeNull()
    for (let i = 0; i < MAX_CLIENTS - 2; i += 1) checkRateLimit(`other-${i}`, 1)
    expect(checkRateLimit('kept', 1)?.status).toBe(429)
    checkRateLimit('one-more', 1)
    checkRateLimit('and-another', 1)
    expect(checkRateLimit('kept', 1)?.status).toBe(429)
    expect(checkRateLimit('first', 1)).toBeNull()
  })
})
