import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const handleTunnelRequest = vi.hoisted(() => vi.fn())

vi.mock('@sentry/nextjs', () => ({ handleTunnelRequest }))

import { POST } from '../route'

const post = (body: string, ip: string) =>
  POST(
    new NextRequest('http://localhost:3000/monitoring', {
      method: 'POST',
      headers: { 'cf-connecting-ip': ip },
      body,
    })
  )

beforeEach(() => {
  handleTunnelRequest.mockReset()
  handleTunnelRequest.mockImplementation(async (request: Request) => {
    return new Response(await request.text())
  })
})

describe('POST /monitoring', () => {
  it('hands the event to the Sentry tunnel unchanged', async () => {
    const res = await post('envelope', '203.0.113.1')
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('envelope')
  })

  it('passes on only the headers the browser SDK reads', async () => {
    handleTunnelRequest.mockResolvedValue(
      new Response(null, {
        status: 429,
        headers: { 'retry-after': '60', 'x-sentry-rate-limits': '60::org', server: 'nginx' },
      })
    )

    const res = await post('envelope', '203.0.113.4')

    expect(res.status).toBe(429)
    expect(Object.fromEntries(res.headers)).toEqual({
      'retry-after': '60',
      'x-sentry-rate-limits': '60::org',
    })
  })

  it('answers 413 for an oversized event', async () => {
    const res = await post('x'.repeat(5 * 1024 * 1024 + 1), '203.0.113.2')
    expect(res.status).toBe(413)
    expect(handleTunnelRequest).not.toHaveBeenCalled()
  })

  it('answers 429 past its request budget', async () => {
    for (let i = 0; i < 120; i += 1) await post('envelope', '203.0.113.3')
    expect((await post('envelope', '203.0.113.3')).status).toBe(429)
    expect(handleTunnelRequest).toHaveBeenCalledTimes(120)
  })
})
