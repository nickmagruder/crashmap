// Logic for scripts/wait-for-deploy.ts, kept free of real time and network so
// scripts/__tests__/wait-for-deploy.test.ts can test it.

/** The full SHA in a health reply, or null if it has none (a build from before `commit` existed). */
export function parseCommit(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('commit' in body)) return null
  const { commit } = body
  // Checked strictly because it goes into a GitHub API URL and the CI log.
  return typeof commit === 'string' && /^[0-9a-f]{40}$/.test(commit) ? commit : null
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>

const REQUEST_TIMEOUT_MS = 10_000

/** Reads the commit the live site reports. Throws if it can't be reached or isn't healthy. */
export async function fetchLiveCommit(
  fetchFn: Fetch,
  siteUrl: string,
  nonce: number
): Promise<string | null> {
  // The unique query and `no-cache` stop any cache on the way answering for the server.
  const url = new URL('/api/health', siteUrl)
  url.searchParams.set('t', String(nonce))
  const res = await fetchFn(url.href, {
    headers: { 'Cache-Control': 'no-cache' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`health check returned HTTP ${res.status}`)
  return parseCommit(await res.json())
}

/** Asks GitHub whether `live` is a later commit that contains `expected`. Throws if it can't tell. */
export async function fetchIsNewer(
  fetchFn: Fetch,
  github: { apiUrl: string; repository: string; token: string },
  expected: string,
  live: string
): Promise<boolean> {
  const res = await fetchFn(
    `${github.apiUrl}/repos/${github.repository}/compare/${expected}...${live}`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${github.token}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  )
  if (!res.ok) throw new Error(`GitHub compare returned HTTP ${res.status}`)
  // `ahead`: live has every commit in expected, plus more. An older build is
  // `behind`; a commit from another branch is `diverged`.
  const body = (await res.json()) as { status?: unknown }
  return body.status === 'ahead'
}

export interface WaitOptions {
  expected: string
  timeoutMs: number
  intervalMs: number
  getLiveCommit: () => Promise<string | null>
  isNewer: (live: string) => Promise<boolean>
  now: () => number
  sleep: (ms: number) => Promise<void>
  log: (message: string) => void
}

export type WaitResult =
  | { outcome: 'live' }
  | { outcome: 'superseded'; live: string }
  | { outcome: 'timeout'; lastSeen: string }

// One line only: the text goes into a workflow command, and a JSON parse error quotes the site's reply.
const message = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).replace(/\s+/g, ' ')

/**
 * Polls until the site runs `expected` or a newer commit that contains it. The second case is a
 * later push replacing this deploy: `expected` alone may then never go live. Errors only mean
 * "not yet", so the timeout is the one way to fail.
 */
export async function waitForDeploy(options: WaitOptions): Promise<WaitResult> {
  const { expected, timeoutMs, intervalMs, getLiveCommit, isNewer, now, sleep, log } = options
  const deadline = now() + timeoutMs
  // A commit's relation to `expected` never changes, so ask GitHub once per commit.
  const notNewer = new Set<string>()

  for (;;) {
    let seen: string
    let live: string | null = null
    try {
      live = await getLiveCommit()
      if (live === expected) return { outcome: 'live' }
      seen = live ?? 'a build that reports no commit'
      if (live !== null && !notNewer.has(live)) {
        if (await isNewer(live)) return { outcome: 'superseded', live }
        notNewer.add(live)
      }
    } catch (error) {
      seen = live
        ? `${live}, but comparing it failed (${message(error)})`
        : `an error (${message(error)})`
    }
    if (now() + intervalMs > deadline) return { outcome: 'timeout', lastSeen: seen }
    log(`waiting for ${expected}; last saw ${seen}`)
    await sleep(intervalMs)
  }
}
