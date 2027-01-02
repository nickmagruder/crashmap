import type { NextConfig } from 'next'
import { withSentryConfig } from '@sentry/nextjs/config'
import { resolveSentryEnvironment } from './lib/sentryConfig'

const isDev = process.env.NODE_ENV === 'development'

// Mapbox requires:
//   - connect-src: tile API, events/telemetry, geocoding
//   - img-src: tile images, sprites (also blob: for canvas snapshots)
//   - worker-src: mapbox-gl spawns workers via blob: URLs
// Next.js requires:
//   - script-src 'unsafe-inline': inline scripts for hydration
//   - script-src 'unsafe-eval': HMR eval in dev only
//   - style-src 'unsafe-inline': Tailwind / Mapbox inject inline styles
// IBM Plex fonts via next/font/google are self-hosted at build time — no external font-src needed.
const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.mapbox.com",
  // Sentry requires connect-src for its ingest endpoints (both legacy and US-region)
  "connect-src 'self' https://*.mapbox.com https://events.mapbox.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io",
  'worker-src blob:',
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['react-map-gl', 'mapbox-gl'],
  devIndicators: false,
  // Inlined into the browser, server and edge bundles at build time (see lib/sentryConfig.ts).
  env: {
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: resolveSentryEnvironment(process.env),
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: cspDirectives },
          // two years; not sent in development, which is served over http
          ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000' }]),
          // belt-and-suspenders with frame-ancestors above
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // deny access to hardware not used by this app
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default withSentryConfig(nextConfig, {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: 'magruderinfo',

  project: 'javascript-nextjs',

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // The ad-blocker tunnel is set up in the Sentry.init calls instead (`tunnel` in the browser,
  // `serveTunnelIntegration` on the server and edge); see lib/sentryConfig.ts.

  webpack: {
    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
})
