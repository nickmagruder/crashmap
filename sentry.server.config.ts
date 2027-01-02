// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever the server handles a request.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from '@sentry/nextjs'
import {
  isHealthCheckTarget,
  SENTRY_DATA_COLLECTION,
  SENTRY_ENABLED,
  SENTRY_ENVIRONMENT,
  SENTRY_TUNNEL_PATH,
} from '@/lib/sentryConfig'

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  // production/staging only on Render; local production builds send nothing. See lib/sentryConfig.ts.
  environment: SENTRY_ENVIRONMENT,
  enabled: SENTRY_ENABLED,
  integrations: [
    // Logs are sent through this integration (Sentry v11 removed `enableLogs`).
    Sentry.consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] }),
    // Forwards the browser's tunnel requests to Sentry. app/monitoring/route.ts
    // receives them, so that they are rate limited and size capped first.
    Sentry.serveTunnelIntegration({ path: SENTRY_TUNNEL_PATH, intercept: false }),
  ],

  // Trace every request except Render's health check, so its traces are never built or uploaded.
  tracesSampler: ({ attributes, inheritOrSampleWith }) =>
    isHealthCheckTarget(attributes?.['url.path'] ?? attributes?.['http.target'])
      ? 0
      : inheritOrSampleWith(1),

  // What Sentry may collect (no IPs, cookies, headers or bodies). See lib/sentryConfig.ts.
  dataCollection: SENTRY_DATA_COLLECTION,
})
