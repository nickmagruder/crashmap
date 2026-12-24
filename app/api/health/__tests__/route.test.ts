import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

const SHA = 'a'.repeat(40)

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('GET /api/health', () => {
  it('returns the deployed commit and nothing else beyond the status', async () => {
    vi.stubEnv('RENDER_GIT_COMMIT', SHA)
    const res = GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok', commit: SHA })
  })

  it('stays healthy with a null commit outside Render', async () => {
    vi.stubEnv('RENDER_GIT_COMMIT', undefined)
    const res = GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok', commit: null })
  })

  it('must not be cached', () => {
    expect(GET().headers.get('Cache-Control')).toBe('no-store')
  })
})
