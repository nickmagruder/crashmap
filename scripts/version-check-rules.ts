// Rules for the CI version check (scripts/version-check.ts). A PR that says
// "Bumped version to X" in its changelog must set the README version line to X, and X
// must be greater than the version on main. This catches the stale bump left
// behind when a branch is brought up to date after another changelog PR
// merges (#271 and #276 each fixed one by hand).

export type Version = [number, number, number]

const VERSION_LINE = /^\*\*Version:\*\*\s*(\d+)\.(\d+)\.(\d+)\s*$/m
const BUMP_CLAIM = /Bumped version to (\d+)\.(\d+)\.(\d+)/g

export function parseVersion(readme: string): Version | null {
  const m = VERSION_LINE.exec(readme)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

export function compareVersions(a: Version, b: Version): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return 0
}

export const formatVersion = (v: Version): string => v.join('.')

/** Every "Bumped version to X" claim in the given lines, in order. */
export function bumpClaims(lines: string[]): Version[] {
  const claims: Version[] = []
  for (const line of lines) {
    for (const m of line.matchAll(BUMP_CLAIM)) {
      claims.push([Number(m[1]), Number(m[2]), Number(m[3])])
    }
  }
  return claims
}

/** The `+` lines of a unified diff, without the `+++` file headers. */
export function addedLines(diff: string): string[] {
  return diff
    .split('\n')
    .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
    .map((l) => l.slice(1))
}

export type VersionCheckInput = {
  /** README.md as it is on the PR branch. */
  readme: string
  /** README.md as it is on the tip of main. */
  mainReadme: string
  /** Lines the PR adds to README.md. */
  added: string[]
}

export type VersionCheckResult = { ok: true; note: string } | { ok: false; errors: string[] }

export function checkVersion({ readme, mainReadme, added }: VersionCheckInput): VersionCheckResult {
  const claims = bumpClaims(added)
  if (claims.length === 0) {
    return { ok: true, note: 'version-check: no version bump claimed in this PR' }
  }
  const current = parseVersion(readme)
  const onMain = parseVersion(mainReadme)
  if (!current || !onMain) {
    return {
      ok: false,
      errors: ['README.md must have a line reading "**Version:** X.Y.Z" here and on main'],
    }
  }
  const errors: string[] = []
  for (const claim of claims) {
    if (compareVersions(claim, current) !== 0) {
      errors.push(
        `the changelog says "Bumped version to ${formatVersion(claim)}" but the README version line is ${formatVersion(current)}`
      )
    }
  }
  if (compareVersions(current, onMain) <= 0) {
    errors.push(
      `the README version line is ${formatVersion(current)}, but main is already at ${formatVersion(onMain)}: ` +
        'another PR merged first, so bump past it and reword this changelog entry'
    )
  }
  return errors.length > 0
    ? { ok: false, errors }
    : {
        ok: true,
        note: `version-check: ok (${formatVersion(onMain)} -> ${formatVersion(current)})`,
      }
}
