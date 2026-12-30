import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // `npm run test:coverage` (and CI) report coverage and fail below the
    // thresholds: a ratchet, not a target. They are the measured values
    // rounded down to whole percents. Raise them when coverage rises; don't
    // lower them to get a change through (CONTRIBUTING.md). Functions is one
    // point lower: CI covers 106 of 252 and local Windows runs 108, cause
    // unknown, and 42% needs all 106.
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
      thresholds: { statements: 44, branches: 43, functions: 41, lines: 45 },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
})
