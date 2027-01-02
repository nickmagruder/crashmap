import { ApolloServer } from '@apollo/server'
import { unwrapResolverError } from '@apollo/server/errors'
import { startServerAndCreateNextHandler } from '@as-integrations/next'
import * as Sentry from '@sentry/nextjs'
import { GraphQLError, Kind } from 'graphql'
import type { SelectionSetNode, ValidationContext, ValidationRule } from 'graphql'
import { NextRequest, NextResponse } from 'next/server'
import { typeDefs } from '@/lib/graphql/typeDefs'
import { resolvers } from '@/lib/graphql/resolvers'
import { oneNamePerFieldRule } from '@/lib/graphql/oneNamePerField'
import { getClientIp, checkRateLimit } from '@/lib/rate-limit'
import { readLimitedBody } from '@/lib/body-limit'

// ── CORS ──────────────────────────────────────────────────────────────────────
// Restrict cross-origin access to known app origins. Same-origin requests from
// crashmap.io itself do not need CORS headers, but these protect against
// third-party sites driving traffic via browser-based cross-origin requests.

const ALLOWED_ORIGINS = new Set([
  'https://crashmap.io',
  'https://crashmap.onrender.com',
  'http://localhost:3000',
])

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
}

function getCorsOrigin(request: NextRequest): string {
  const origin = request.headers.get('origin')
  return origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://crashmap.io'
}

// Clone a Response, copying its body/status/headers, then add CORS headers.
async function withCors(response: Response, request: NextRequest): Promise<NextResponse> {
  const headers = new Headers(response.headers)
  headers.set('Access-Control-Allow-Origin', getCorsOrigin(request))
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value)
  }
  return new NextResponse(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

// ── Query depth limiting ──────────────────────────────────────────────────────
// Rejects queries deeper than MAX_DEPTH before they reach any resolver.
// Our schema is shallow (max legitimate depth ≈ 3), so 5 leaves ample headroom.

const MAX_DEPTH = 5

// How deeply fields nest below a selection set. A fragment's fields count at the
// level where it is spread. Fragment cycles never reach this: see MAX_SELECTIONS.
function queryDepth(context: ValidationContext, { selections }: SelectionSetNode): number {
  const depths = selections.map((selection) => {
    if (selection.kind === Kind.FRAGMENT_SPREAD) {
      const fragment = context.getFragment(selection.name.value)
      return fragment ? queryDepth(context, fragment.selectionSet) : 0
    }
    if (selection.kind === Kind.INLINE_FRAGMENT) {
      return queryDepth(context, selection.selectionSet)
    }
    return selection.selectionSet ? 1 + queryDepth(context, selection.selectionSet) : 1
  })
  return Math.max(0, ...depths)
}

const depthLimitRule: ValidationRule = (context: ValidationContext) => ({
  OperationDefinition(operation) {
    if (queryDepth(context, operation.selectionSet) > MAX_DEPTH) {
      context.reportError(new GraphQLError(`Query depth limit exceeded (max: ${MAX_DEPTH}).`))
    }
  },
})

// ── Apollo Server ─────────────────────────────────────────────────────────────

// The app's own queries are far below this; it bounds the work of parsing and
// validating one document.
const MAX_TOKENS = 1000

// Selections counted with every fragment spread expanded. Apollo counts them
// without expanding, and runs `validationRules` only if the count and the
// standard rules pass, so those rules see a bounded, valid document.
const MAX_SELECTIONS = 1000

// The app's own requests are a few kilobytes.
const MAX_BODY_BYTES = 32 * 1024

const server = new ApolloServer({
  typeDefs,
  resolvers,
  validationRules: [depthLimitRule, oneNamePerFieldRule],
  parseOptions: { maxTokens: MAX_TOKENS },
  maxRecursiveSelections: MAX_SELECTIONS,
  // Unexpected errors go to Sentry; the client gets a fixed message.
  formatError: (formattedError, error) => {
    if (formattedError.extensions?.code !== 'INTERNAL_SERVER_ERROR') return formattedError
    Sentry.captureException(unwrapResolverError(error))
    return { message: 'Internal server error', extensions: { code: 'INTERNAL_SERVER_ERROR' } }
  },
})

const handler = startServerAndCreateNextHandler<NextRequest>(server)

export async function OPTIONS(request: NextRequest) {
  return withCors(new Response(null, { status: 204 }), request)
}

export async function GET(request: NextRequest) {
  const limited = checkRateLimit(getClientIp(request))
  if (limited) return limited
  return withCors(await handler(request), request)
}

export async function POST(request: NextRequest) {
  const limited = checkRateLimit(getClientIp(request))
  if (limited) return limited
  const body = await readLimitedBody(request, MAX_BODY_BYTES)
  if (!body) return withCors(new Response('Request body too large', { status: 413 }), request)
  const { url, method, headers } = request
  return withCors(await handler(new NextRequest(url, { method, headers, body })), request)
}
