// Rules for the CI version check (scripts/version-check.ts). A PR bumps the
// version when it adds a new "Bumped version to X" claim to the changelog or
// changes the README version line. A PR that bumps must set the version line
// to every new claim, and the version must be greater than the base branch's
// (main, or `staging` for a restyle task branch). This
// catches the stale bump left behind when a branch is brought up to date after
// another changelog PR merges (#271 and #278 each fixed one by hand).

export type Version = [number, number, number]

const VERSION_LINE = /^\*\*Version:\*\*\s*(\d+)\.(\d+)\.(\d+)\s*$/m
const BUMP_CLAIM = /Bumped version to (\d+)\.(\d+)\.(\d+)/gi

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

/**
 * Claims on added lines that no removed line accounts for. Moving or
 * rewording an older entry removes and re-adds its claim, so each removed
 * claim cancels one equal added claim.
 */
export function newClaims(added: string[], removed: string[]): Version[] {
  const pending = bumpClaims(removed).map(formatVersion)
  return bumpClaims(added).filter((claim) => {
    const i = pending.indexOf(formatVersion(claim))
    if (i === -1) return true
    pending.splice(i, 1)
    return false
  })
}

/** The lines of a unified diff's hunks, skipping the file headers before the first `@@`. */
function hunkLines(diff: string): string[] {
  const lines = diff.split('\n')
  const first = lines.findIndex((l) => l.startsWith('@@'))
  return first === -1 ? [] : lines.slice(first)
}

/** The `+` lines of a unified diff. */
export function addedLines(diff: string): string[] {
  return hunkLines(diff)
    .filter((l) => l.startsWith('+'))
    .map((l) => l.slice(1))
}

/** The `-` lines of a unified diff. */
export function removedLines(diff: string): string[] {
  return hunkLines(diff)
    .filter((l) => l.startsWith('-'))
    .map((l) => l.slice(1))
}

export type VersionCheckInput = {
  /** README.md as it is on the PR branch. */
  readme: string
  /** The branch the PR is compared with, for the messages. Defaults to main. */
  baseName?: string
  /** README.md as it is on the tip of the base branch. */
  tipReadme: string
  /** README.md at the merge base of the PR branch and the base branch. */
  baseReadme: string
  /** Lines the PR adds to README.md. */
  added: string[]
  /** Lines the PR removes from README.md. */
  removed: string[]
}

export type VersionCheckResult = { ok: true; note: string } | { ok: false; errors: string[] }

export function checkVersion({
  readme,
  baseName = 'main',
  tipReadme,
  baseReadme,
  added,
  removed,
}: VersionCheckInput): VersionCheckResult {
  const claims = newClaims(added, removed)
  const current = parseVersion(readme)
  const atBase = parseVersion(baseReadme)
  const lineChanged = current === null || atBase === null || compareVersions(current, atBase) !== 0
  if (claims.length === 0 && !lineChanged) {
    return { ok: true, note: 'version-check: no version bump in this PR' }
  }
  const onTip = parseVersion(tipReadme)
  if (!current || !onTip) {
    return {
      ok: false,
      errors: [`README.md must have a line reading "**Version:** X.Y.Z" here and on ${baseName}`],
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
  if (compareVersions(current, onTip) <= 0) {
    errors.push(
      `the README version line is ${formatVersion(current)}, but ${baseName} is already at ${formatVersion(onTip)}: ` +
        'another PR merged first, so bump past it and reword this changelog entry'
    )
  }
  return errors.length > 0
    ? { ok: false, errors }
    : {
        ok: true,
        note: `version-check: ok (${formatVersion(onTip)} -> ${formatVersion(current)})`,
      }
}
