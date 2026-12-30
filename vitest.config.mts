import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // `npm run test:coverage` (and CI) report coverage and fail below the
    // thresholds: a ratchet, not a target. They are the measured values
    // rounded down to whole percents. Raise them when coverage rises; don't
    // lower them to get a change through (CONTRIBUTING.md). Functions are
    // one point lower, because losing a single covered one would fail them
    // otherwise: 56% needs all 143 functions that CI covers (local Windows
    // runs cover one or two more statements and functions, cause unknown).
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
      thresholds: { statements: 61, branches: 56, functions: 55, lines: 62 },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
})
