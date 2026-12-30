import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // `npm run test:coverage` (and CI) report coverage and fail below the
    // thresholds: a ratchet, not a target. They are the measured values
    // rounded down to whole percents. Raise them when coverage rises; don't
    // lower them to get a change through (CONTRIBUTING.md). Branches and
    // functions are one point lower, because losing a single covered one would
    // fail them otherwise: 50% needs all 354 branches that CI covers, and 45%
    // needs all 114 functions (local Windows runs cover 115 or 116, cause
    // unknown).
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      include: [
        'app/**/*.{ts,tsx}',
        'components/**/*.{ts,tsx}',
        'context/**/*.{ts,tsx}',
        'lib/**/*.{ts,tsx}',
      ],
      exclude: ['**/__tests__/**', '**/__generated__/**', 'lib/generated/**', 'components/ui/**'],
      thresholds: { statements: 51, branches: 49, functions: 44, lines: 52 },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
})
