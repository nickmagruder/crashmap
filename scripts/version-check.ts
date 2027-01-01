// CI check: a PR's version bump must match the README version line and be
// ahead of the base branch: GUARDS_BASE (ci.yml sets it), else main. Skipped on
// main and on the base branch itself, so a push to `staging` isn't checked.
// Rules and tests: scripts/version-check-rules.ts, scripts/__tests__/.
// Needs full history and the base branch on origin (CI uses fetch-depth: 0).

import { execFileSync } from 'node:child_process'
import { addedLines, checkVersion, removedLines } from './version-check-rules.ts'

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })

const base = process.env.GUARDS_BASE || 'main'
const branch = git('rev-parse', '--abbrev-ref', 'HEAD').trim()
const onBase = ['main', base].find(
  (name) => process.env.GITHUB_REF === `refs/heads/${name}` || branch === name
)
if (onBase) {
  console.log(`version-check: on ${onBase}, nothing to compare`)
  process.exit(0)
}

let mergeBase: string
try {
  mergeBase = git('merge-base', `origin/${base}`, 'HEAD').trim()
} catch {
  console.error(
    `version-check: no merge base with origin/${base}; run \`git fetch origin ${base}\` first`
  )
  process.exit(1)
}

const diff = git('diff', '--unified=0', mergeBase, 'HEAD', '--', 'README.md')
const result = checkVersion({
  readme: git('show', 'HEAD:README.md'),
  baseName: base,
  tipReadme: git('show', `origin/${base}:README.md`),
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
