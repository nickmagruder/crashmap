import { describe, expect, it, vi } from 'vitest'

const serveTunnelIntegration = vi.hoisted(() => vi.fn())

vi.mock('@sentry/nextjs', () => ({
  init: vi.fn(),
  consoleLoggingIntegration: vi.fn(),
  serveTunnelIntegration,
  withSentryConfig: (config: unknown) => config,
}))

describe('server configuration', () => {
  it('leaves the tunnel requests to app/monitoring/route.ts', async () => {
    await import('../../sentry.server.config')
    await import('../../sentry.edge.config')

    expect(serveTunnelIntegration.mock.calls).toEqual([
      [{ path: '/monitoring', intercept: false }],
      [{ path: '/monitoring', intercept: false }],
    ])
  })

  it('sends Strict-Transport-Security outside development', async () => {
    const { default: config } = await import('../../next.config')
    const rules = (await config.headers?.()) ?? []

    expect(rules.flatMap((rule) => rule.headers)).toContainEqual({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000',
    })
  })
})
