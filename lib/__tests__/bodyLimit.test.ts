import { describe, expect, it } from 'vitest'
import { readLimitedBody } from '@/lib/body-limit'

const post = (body?: string, headers?: Record<string, string>) =>
  new Request('http://localhost:3000/', { method: 'POST', body, headers })

describe('readLimitedBody', () => {
  it('returns a body within the limit', async () => {
    const body = await readLimitedBody(post('abcd'), 4)
    expect(new TextDecoder().decode(body ?? undefined)).toBe('abcd')
  })

  it('returns an empty body for a request without one', async () => {
    expect(await readLimitedBody(post(), 4)).toHaveLength(0)
  })

  it('refuses a body over the limit', async () => {
    expect(await readLimitedBody(post('abcde'), 4)).toBeNull()
  })

  it('refuses a request that declares a body over the limit', async () => {
    expect(await readLimitedBody(post('a', { 'content-length': '5' }), 4)).toBeNull()
  })
})
