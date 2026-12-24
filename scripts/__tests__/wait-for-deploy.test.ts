import { describe, expect, it, vi } from 'vitest'
import {
  fetchIsNewer,
  fetchLiveCommit,
  parseCommit,
  waitForDeploy,
  type Fetch,
  type WaitOptions,
} from '../wait-for-deploy-rules.ts'

const OLD = '0'.repeat(40)
const EXPECTED = 'e'.repeat(40)
const NEWER = 'f'.repeat(40)

type Reply = string | null | Error

// Runs the wait on a fake clock. `replies` are the site's answers in order;
// the last one repeats.
const run = async (replies: Reply[], over: Partial<WaitOptions> = {}) => {
  let time = 0
  let polls = 0
  const isNewer = vi.fn((live: string) => Promise.resolve(live === NEWER))
  const result = await waitForDeploy({
    expected: EXPECTED,
    timeoutMs: 100,
    intervalMs: 10,
    getLiveCommit: () => {
      const reply = replies[Math.min(polls++, replies.length - 1)]
      return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply)
    },
    isNewer,
    now: () => time,
    sleep: (ms) => {
      time += ms
      return Promise.resolve()
    },
    log: () => {},
    ...over,
  })
  return { result, polls, isNewer, elapsed: time }
}

describe('waitForDeploy', () => {
  it('returns at once when the expected commit is live', async () => {
    const { result, polls, elapsed } = await run([EXPECTED])
    expect(result).toEqual({ outcome: 'live' })
    expect(polls).toBe(1)
    expect(elapsed).toBe(0)
  })

  it('keeps polling while the previous build answers', async () => {
    const { result, polls } = await run([OLD, OLD, EXPECTED])
    expect(result).toEqual({ outcome: 'live' })
    expect(polls).toBe(3)
  })

  it('keeps polling through a build that reports no commit, and through errors', async () => {
    const { result } = await run([null, new Error('HTTP 502'), EXPECTED])
    expect(result).toEqual({ outcome: 'live' })
  })

  it('stops when a newer commit replaced this deploy', async () => {
    const { result } = await run([OLD, NEWER])
    expect(result).toEqual({ outcome: 'superseded', live: NEWER })
  })

  it('times out on the previous build, naming it', async () => {
    const { result, elapsed } = await run([OLD])
    expect(result).toEqual({ outcome: 'timeout', lastSeen: OLD })
    expect(elapsed).toBe(100)
  })

  it('times out on a site that keeps failing, naming the error', async () => {
    const { result } = await run([new Error('HTTP 502')])
    expect(result).toEqual({ outcome: 'timeout', lastSeen: 'an error (HTTP 502)' })
  })

  it('keeps an error on one line, so it cannot start a workflow command', async () => {
    const { result } = await run([new Error('bad "x\n::warning::injected"')])
    expect(result).toEqual({
      outcome: 'timeout',
      lastSeen: 'an error (bad "x ::warning::injected")',
    })
  })

  it('names the live commit when comparing it keeps failing', async () => {
    const { result } = await run([NEWER], { isNewer: () => Promise.reject(new Error('HTTP 403')) })
    expect(result).toEqual({
      outcome: 'timeout',
      lastSeen: `${NEWER}, but comparing it failed (HTTP 403)`,
    })
  })

  it('times out on a build that never reports a commit', async () => {
    const { result } = await run([null])
    expect(result).toEqual({ outcome: 'timeout', lastSeen: 'a build that reports no commit' })
  })

  it('compares each commit once', async () => {
    const { isNewer } = await run([OLD, OLD, OLD, EXPECTED])
    expect(isNewer).toHaveBeenCalledTimes(1)
  })

  it('retries a failed comparison instead of guessing', async () => {
    const isNewer = vi
      .fn<WaitOptions['isNewer']>()
      .mockRejectedValueOnce(new Error('HTTP 503'))
      .mockResolvedValue(true)
    const { result, polls } = await run([NEWER], { isNewer })
    expect(result).toEqual({ outcome: 'superseded', live: NEWER })
    expect(polls).toBe(2)
  })
})

describe('parseCommit', () => {
  it('reads a full SHA', () => {
    expect(parseCommit({ status: 'ok', commit: EXPECTED })).toBe(EXPECTED)
  })

  it.each([
    [{ status: 'ok' }],
    [{ commit: null }],
    [{ commit: 'abc1234' }],
    [{ commit: `${EXPECTED}\n::error::injected` }],
    [null],
    ['ok'],
  ])('returns null for %j', (body) => {
    expect(parseCommit(body)).toBeNull()
  })
})

describe('fetchLiveCommit', () => {
  it('asks the health endpoint with caches bypassed', async () => {
    const fetchFn = vi.fn<Fetch>(() =>
      Promise.resolve(Response.json({ status: 'ok', commit: EXPECTED }))
    )
    expect(await fetchLiveCommit(fetchFn, 'https://crashmap.io', 42)).toBe(EXPECTED)
    const [url, init] = fetchFn.mock.calls[0]
    expect(url).toBe('https://crashmap.io/api/health?t=42')
    expect(new Headers(init.headers).get('Cache-Control')).toBe('no-cache')
  })

  it('throws on an unhealthy reply', async () => {
    const fetchFn = () => Promise.resolve(new Response('', { status: 502 }))
    await expect(fetchLiveCommit(fetchFn, 'https://crashmap.io', 1)).rejects.toThrow('HTTP 502')
  })
})

describe('fetchIsNewer', () => {
  const github = { apiUrl: 'https://api.github.com', repository: 'o/r', token: 't' }

  it.each([
    ['ahead', true],
    ['behind', false],
    ['diverged', false],
    ['identical', false],
  ])('treats a live commit that is %s as newer: %s', async (status, newer) => {
    const fetchFn = vi.fn<Fetch>(() => Promise.resolve(Response.json({ status })))
    expect(await fetchIsNewer(fetchFn, github, EXPECTED, NEWER)).toBe(newer)
    expect(fetchFn.mock.calls[0][0]).toBe(
      `https://api.github.com/repos/o/r/compare/${EXPECTED}...${NEWER}`
    )
  })

  it('throws when GitHub refuses, so the caller retries', async () => {
    const fetchFn = () => Promise.resolve(new Response('', { status: 403 }))
    await expect(fetchIsNewer(fetchFn, github, EXPECTED, NEWER)).rejects.toThrow('HTTP 403')
  })
})
