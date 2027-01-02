import { vi, describe, it, expect, beforeEach } from 'vitest'
import { print, parse, visit, Kind, getIntrospectionQuery } from 'graphql'
import type { DocumentNode } from 'graphql'
import { NextRequest } from 'next/server'
import {
  GET_CITIES,
  GET_COUNTIES,
  GET_CRASHES,
  GET_CRASHES_EXPORT,
  GET_FILTER_OPTIONS,
} from '@/lib/graphql/queries'

const mockPrisma = vi.hoisted(() => ({
  crashData: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn(),
  },
  $queryRaw: vi.fn(),
}))

const captureException = vi.hoisted(() => vi.fn())

vi.mock('@/lib/prisma', () => ({ prisma: mockPrisma }))
vi.mock('@sentry/nextjs', () => ({ captureException }))

import { POST } from '../route'

let requests = 0

async function post(query: string, operationName?: string) {
  // A fresh address per request keeps the rate limiter out of these tests.
  requests += 1
  const res = await POST(
    new NextRequest('http://localhost:3000/api/graphql', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': `10.0.0.${requests}`,
      },
      body: JSON.stringify({ query, operationName }),
    })
  )
  const body = (await res.json()) as { data?: unknown; errors?: { message: string }[] }
  return { status: res.status, errors: (body.errors ?? []).map((e) => e.message) }
}

/** What Apollo Client sends: `__typename` added to every nested selection set. */
function asSentByClient(document: DocumentNode): string {
  return print(
    visit(document, {
      SelectionSet(node, _key, parent) {
        if (parent && !Array.isArray(parent) && 'kind' in parent && parent.kind === Kind.FIELD) {
          const typename = { kind: Kind.FIELD, name: { kind: Kind.NAME, value: '__typename' } }
          return { ...node, selections: [...node.selections, typename] }
        }
        return undefined
      },
    })
  )
}

const ONE_NAME = /under one name/

beforeEach(() => {
  vi.clearAllMocks()
  mockPrisma.crashData.findMany.mockResolvedValue([])
  mockPrisma.crashData.findUnique.mockResolvedValue(null)
  mockPrisma.crashData.count.mockResolvedValue(0)
  mockPrisma.crashData.groupBy.mockResolvedValue([])
  mockPrisma.$queryRaw.mockResolvedValue([])
})

describe('POST /api/graphql field selections', () => {
  it.each([
    ['a root field', '{ a: crashes { totalCount } b: crashes { totalCount } }'],
    ['an aliased and a plain root field', '{ crashes { totalCount } b: crashes { totalCount } }'],
    ['a list field', '{ crashes { a: items { mode } b: items { mode } } }'],
    ['a leaf field', '{ crashes { items { a: mode b: mode } } }'],
    ['a field with arguments', '{ filterOptions { a: cities b: cities(state: "x") } }'],
    ['__typename', '{ crashes { items { a: __typename b: __typename } } }'],
    [
      'selections merged from two blocks',
      '{ crashes { items { a: mode } } crashes { items { b: mode } } }',
    ],
    ['an inline fragment', '{ crashes { items { mode ... on Crash { a: mode } } } }'],
    ['a named fragment', '{ crashes { items { mode ...F } } } fragment F on Crash { again: mode }'],
    [
      'fragments on the query type',
      '{ ...A ...B } fragment A on Query { a: crashes { totalCount } } fragment B on Query { b: crashes { totalCount } }',
    ],
  ])('rejects a second name for %s', async (_label, query) => {
    const { status, errors } = await post(query)

    expect(status).toBe(400)
    expect(errors.some((m) => ONE_NAME.test(m))).toBe(true)
    expect(mockPrisma.crashData.findMany).not.toHaveBeenCalled()
    expect(mockPrisma.crashData.count).not.toHaveBeenCalled()
    expect(mockPrisma.$queryRaw).not.toHaveBeenCalled()
  })

  it.each([
    ['one alias', '{ only: crashes { rows: items { mode } } }'],
    ['the same name twice', '{ crashes { items { mode mode } } crashes { totalCount } }'],
    [
      'one of each root field',
      '{ crashes { totalCount } crash(colliRptNum: "1") { mode } crashStats { totalCrashes } filterOptions { states } }',
    ],
    ['one fragment used twice', '{ crashes { items { ...F ...F } } } fragment F on Crash { mode }'],
  ])('accepts %s', async (_label, query) => {
    const { status, errors } = await post(query)

    expect(errors).toEqual([])
    expect(status).toBe(200)
  })

  it('accepts two operations that each select the field once', async () => {
    const { status, errors } = await post(
      'query A { a: crashes { totalCount } } query B { b: crashes { totalCount } }',
      'A'
    )

    expect(errors).toEqual([])
    expect(status).toBe(200)
  })

  // Only introspection types nest deeply enough to reach the limit.
  it.each([
    [
      'a named fragment',
      '{ __schema { types { ...F } } } fragment F on __Type { fields { type { ofType { name } } } }',
    ],
    [
      'two chained fragments',
      '{ __schema { types { ...F } } } fragment F on __Type { fields { ...G } } fragment G on __Field { type { ofType { name } } }',
    ],
    ['plain fields', '{ __schema { types { fields { type { ofType { name } } } } } }'],
  ])('counts depth through %s', async (_label, query) => {
    const { status, errors } = await post(query)

    expect(status).toBe(400)
    expect(errors).toEqual(['Query depth limit exceeded (max: 5).'])
  })

  it.each([
    [
      'a named fragment',
      '{ __schema { types { ...F } } } fragment F on __Type { fields { type { name } } }',
    ],
    ['an inline fragment', '{ __schema { types { ... on __Type { fields { type { name } } } } } }'],
  ])('allows the maximum depth with %s', async (_label, query) => {
    const { status, errors } = await post(query)

    expect(errors).toEqual([])
    expect(status).toBe(200)
  })

  it('leaves the introspection query to the depth limit', async () => {
    const { errors } = await post(getIntrospectionQuery())

    expect(errors).toEqual(['Query depth limit exceeded (max: 5).'])
  })

  it.each([
    ['GetFilterOptions', GET_FILTER_OPTIONS],
    ['GetCounties', GET_COUNTIES],
    ['GetCities', GET_CITIES],
    ['GetCrashes', GET_CRASHES],
    ['GetCrashesExport', GET_CRASHES_EXPORT],
  ])("accepts the app's %s query", async (_name, document) => {
    const { status, errors } = await post(asSentByClient(parse(print(document))))

    expect(errors).toEqual([])
    expect(status).toBe(200)
  })

  it('ends on a fragment that spreads itself', async () => {
    const { status } = await post(
      '{ crashes { ...F } } fragment F on CrashResult { items { ...F } }'
    )

    expect(status).toBe(400)
  })

  it('rejects fragments that expand past the selection limit', async () => {
    // Six levels of ten spreads each: a few hundred tokens, a million selections.
    const names = Array.from({ length: 10 }, (_, i) => `f${i}`)
    const fragments = Array.from({ length: 6 }, (_, level) => {
      const below = level < 5 ? ` { ...F${level + 1} }` : ''
      return `fragment F${level} on Query { ${names.map((name) => name + below).join(' ')} }`
    })

    const { status, errors } = await post(`{ ...F0 } ${fragments.join(' ')}`)

    expect(status).toBe(400)
    expect(errors.join('\n')).toMatch(/recursively requests too many selections/)
    expect(errors.join('\n')).not.toMatch(/under one name only/)
  })

  it('stops parsing a document over the token limit', async () => {
    const { status, errors } = await post(`{ crashes { items { ${'mode '.repeat(1000)}} } }`)

    expect(status).toBe(400)
    expect(errors[0]).toMatch(/more that 1000 tokens/)
    expect(mockPrisma.crashData.findMany).not.toHaveBeenCalled()
  })
})

describe('POST /api/graphql limits and errors', () => {
  it('answers 413 for an oversized body', async () => {
    const res = await POST(
      new NextRequest('http://localhost:3000/api/graphql', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.1.0.1' },
        body: 'x'.repeat(40_000),
      })
    )
    expect(res.status).toBe(413)
  })

  it('answers an unexpected error with a fixed message and reports the original', async () => {
    const failure = new Error('connect ECONNREFUSED db:5432')
    mockPrisma.crashData.findMany.mockRejectedValue(failure)

    const { errors } = await post('{ crashes { totalCount items { mode } } }')

    expect(errors).toEqual(['Internal server error'])
    expect(captureException).toHaveBeenCalledWith(failure)
  })

  it.each([
    ['a date in another form', '{ crashes(filter: { dateFrom: "June" }) { totalCount } }'],
    ['an impossible date', '{ crashes(filter: { dateTo: "2024-13-01" }) { totalCount } }'],
    ['a day the month lacks', '{ crashes(filter: { dateTo: "2024-02-31" }) { totalCount } }'],
    ['a year out of range', '{ crashes(filter: { year: 99999 }) { totalCount } }'],
    ['a negative limit', '{ crashes(limit: -1) { totalCount } }'],
    ['a negative offset', '{ crashes(offset: -1) { totalCount } }'],
    [
      'too many severity values',
      `{ crashes(filter: { severity: [${'"Death",'.repeat(21)}] }) { totalCount } }`,
    ],
  ])('refuses %s', async (_name, query) => {
    const { errors } = await post(query)

    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/must be|takes at most/)
    expect(mockPrisma.crashData.findMany).not.toHaveBeenCalled()
  })
})
