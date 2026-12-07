// CI check: a PR's version bump must match the README version line and be
// ahead of main. Rules and tests: scripts/version-check-rules.ts, scripts/__tests__/.
// Needs full history and origin/main (the CI checkout uses fetch-depth: 0).

import { execFileSync } from 'node:child_process'
import { addedLines, checkVersion, removedLines } from './version-check-rules.ts'

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })

const branch = git('rev-parse', '--abbrev-ref', 'HEAD').trim()
if (process.env.GITHUB_REF === 'refs/heads/main' || branch === 'main') {
  console.log('version-check: on main, nothing to compare')
  process.exit(0)
}

let mergeBase: string
try {
  mergeBase = git('merge-base', 'origin/main', 'HEAD').trim()
} catch {
  console.error('version-check: no merge base with origin/main; run `git fetch origin main` first')
  process.exit(1)
}

const diff = git('diff', '--unified=0', mergeBase, 'HEAD', '--', 'README.md')
const result = checkVersion({
  readme: git('show', 'HEAD:README.md'),
  mainReadme: git('show', 'origin/main:README.md'),
  baseReadme: git('show', `${mergeBase}:README.md`),
  added: addedLines(diff),
  removed: removedLines(diff),
})

if (result.ok) {
  console.log(result.note)
  process.exit(0)
}
for (const error of result.errors) console.error(`version-check: ${error}`)
process.exit(1)
