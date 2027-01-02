import * as Sentry from '@sentry/nextjs'
import { NextRequest } from 'next/server'

import { readLimitedBody } from '@/lib/body-limit'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

// Where the browser's Sentry SDK sends its events (SENTRY_TUNNEL_PATH). It has its
// own request budget, and a size cap that leaves room for session replay segments.
const MAX_REQUESTS = 120
const MAX_BODY_BYTES = 5 * 1024 * 1024

export async function POST(request: NextRequest) {
  const limited = checkRateLimit(`monitoring:${getClientIp(request)}`, MAX_REQUESTS)
  if (limited) return limited
  const body = await readLimitedBody(request, MAX_BODY_BYTES)
  if (!body) return new Response('Request body too large', { status: 413 })
  const { url, method, headers } = request
  return Sentry.handleTunnelRequest(new Request(url, { method, headers, body }))
}
