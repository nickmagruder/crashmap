import { isIP } from 'node:net'

import { NextRequest } from 'next/server'

const WINDOW_MS = 60_000
const MAX_REQUESTS = 60
// Bounds the memory the store can take; the least recently seen client goes first.
export const MAX_CLIENTS = 10_000

// Map<ip, request timestamps[]> — timestamps are ms epoch values, oldest-first
const store = new Map<string, number[]>()

// Periodic sweep: evict IPs with no activity in the last window
setInterval(
  () => {
    const cutoff = Date.now() - WINDOW_MS
    for (const [ip, timestamps] of store) {
      const fresh = timestamps.filter((t) => t >= cutoff)
      if (fresh.length === 0) store.delete(ip)
      else store.set(ip, fresh)
    }
  },
  5 * 60 * 1000
)

// One subscriber usually holds a whole IPv6 /64, so its addresses share a budget.
function clientKey(ip: string): string {
  if (isIP(ip) === 4) return ip
  const mapped = /^::ffff:(\d+(?:\.\d+){3})$/i.exec(ip)
  if (mapped) return mapped[1]
  const [head, tail] = ip.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const zeros = tail === undefined ? 0 : 8 - left.length - right.length
  const groups = [...left, ...Array<string>(zeros).fill('0'), ...right]
  const prefix = groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16))
  return `${prefix.join(':')}::/64`
}

export function getClientIp(request: NextRequest): string {
  // Render serves every request through Cloudflare, which sets this header itself.
  // Without it, only the entry the nearest proxy appended counts.
  const candidates = [
    request.headers.get('cf-connecting-ip'),
    request.headers.get('x-forwarded-for')?.split(',').at(-1),
  ]
  for (const candidate of candidates) {
    const ip = candidate?.trim()
    if (ip && isIP(ip)) return clientKey(ip)
  }
  return '127.0.0.1'
}

function remember(key: string, timestamps: number[]) {
  // Re-inserting keeps the Map ordered from least to most recently seen.
  store.delete(key)
  if (store.size >= MAX_CLIENTS) {
    const oldest = store.keys().next().value
    if (oldest !== undefined) store.delete(oldest)
  }
  store.set(key, timestamps)
}

/**
 * Returns null if the request is allowed.
 * Returns a 429 Response if the rate limit is exceeded.
 */
export function checkRateLimit(key: string, maxRequests = MAX_REQUESTS): Response | null {
  const now = Date.now()
  const cutoff = now - WINDOW_MS
  const timestamps = (store.get(key) ?? []).filter((t) => t >= cutoff)

  if (timestamps.length >= maxRequests) {
    remember(key, timestamps)
    const retryAfter = Math.ceil((timestamps[0] + WINDOW_MS - now) / 1000)
    return new Response(
      JSON.stringify({
        errors: [
          {
            message: 'Too many requests. Please slow down.',
            extensions: { code: 'RATE_LIMITED' },
          },
        ],
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(retryAfter),
        },
      }
    )
  }

  timestamps.push(now)
  remember(key, timestamps)
  return null
}
