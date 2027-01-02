// This repo's settings for the CI change guards (change-guards.ts). The other
// guard files are verbatim copies of clankers templates/change-guards/; this
// one is the repo's own. Lockfiles are always skipped.

import type { GuardConfig } from './change-guards-rules.ts'

export default {
  // Generated code, out of the rules and the size count. `components/ui/` holds
  // what the shadcn CLI writes. The one hand edit is full-strength focus rings,
  // which `add -o` undoes and `lib/__tests__/theme.test.ts` catches.
  generated: [/(^|\/)__generated__\//, /^lib\/generated\//, /^components\/ui\//],
  // Folders whose files all count as tests, besides test file names.
  testDirs: ['__tests__'],
} satisfies GuardConfig
