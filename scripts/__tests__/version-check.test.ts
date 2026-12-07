import { describe, expect, it } from 'vitest'
import {
  addedLines,
  bumpClaims,
  checkVersion,
  compareVersions,
  newClaims,
  parseVersion,
  removedLines,
  type VersionCheckInput,
} from '../version-check-rules.ts'

const readme = (v: string) => `# CrashMap\n\n**Version:** ${v}\n\nBody\n`

// The merge base defaults to main (a branch just updated from main) and
// nothing removed, unless a test says otherwise.
const input = (
  over: Partial<VersionCheckInput> & Pick<VersionCheckInput, 'readme' | 'mainReadme' | 'added'>
): VersionCheckInput => ({ baseReadme: over.mainReadme, removed: [], ...over })

describe('parseVersion', () => {
  it('reads the version line', () => {
    expect(parseVersion(readme('0.7.9'))).toEqual([0, 7, 9])
  })
  it('returns null without one', () => {
    expect(parseVersion('# CrashMap\n')).toBeNull()
  })
})

describe('compareVersions', () => {
  it('orders numerically, not as text', () => {
    expect(compareVersions([0, 7, 10], [0, 7, 9])).toBeGreaterThan(0)
    expect(compareVersions([0, 8, 0], [0, 7, 99])).toBeGreaterThan(0)
    expect(compareVersions([0, 7, 8], [0, 7, 8])).toBe(0)
  })
})

describe('addedLines and bumpClaims', () => {
  it('keeps only added lines and finds every claim', () => {
    const diff = [
      '--- a/README.md',
      '+++ b/README.md',
      '@@ -3 +3 @@',
      '-**Version:** 0.7.8',
      '+**Version:** 0.7.9',
      '@@ -900 +900 @@',
      '-- old entry. Bumped version to 0.7.8.',
      '+- new entry. Bumped version to 0.7.9.',
    ].join('\n')
    const added = addedLines(diff)
    expect(added).toEqual(['**Version:** 0.7.9', '- new entry. Bumped version to 0.7.9.'])
    expect(bumpClaims(added)).toEqual([[0, 7, 9]])
    expect(removedLines(diff)).toEqual([
      '**Version:** 0.7.8',
      '- old entry. Bumped version to 0.7.8.',
    ])
  })

  it('matches a claim in any case', () => {
    expect(bumpClaims(['bumped version to 0.7.9.'])).toEqual([[0, 7, 9]])
  })
})

describe('newClaims', () => {
  it('cancels each removed claim against one equal added claim', () => {
    const added = ['- moved. Bumped version to 0.7.8.', '- new. Bumped version to 0.7.9.']
    const removed = ['- moved. Bumped version to 0.7.8.']
    expect(newClaims(added, removed)).toEqual([[0, 7, 9]])
  })

  it('keeps a second copy of a claim that was removed once', () => {
    const line = '- Bumped version to 0.7.8.'
    expect(newClaims([line, line], [line])).toEqual([[0, 7, 8]])
  })
})

describe('checkVersion', () => {
  it('passes a PR that claims no bump (Dependabot, outside contributors)', () => {
    const r = checkVersion(
      input({
        readme: readme('0.7.8'),
        mainReadme: readme('0.7.8'),
        added: ['- a fix'],
      })
    )
    expect(r.ok).toBe(true)
  })

  it('passes a bump that matches the version line and is ahead of main', () => {
    const r = checkVersion(
      input({
        readme: readme('0.7.9'),
        mainReadme: readme('0.7.8'),
        added: ['- entry. Bumped version to 0.7.9.'],
      })
    )
    expect(r).toEqual({ ok: true, note: 'version-check: ok (0.7.8 -> 0.7.9)' })
  })

  it('fails the stale bump left after updating from main (#275 after #271)', () => {
    const r = checkVersion(
      input({
        readme: readme('0.7.8'),
        mainReadme: readme('0.7.8'),
        added: ['- close-out notes. Bumped version to 0.7.8.'],
      })
    )
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.errors).toHaveLength(1)
      expect(r.errors[0]).toContain('main is already at 0.7.8')
    }
  })

  it('fails when the claim and the version line disagree', () => {
    const r = checkVersion(
      input({
        readme: readme('0.7.9'),
        mainReadme: readme('0.7.8'),
        added: ['- entry. Bumped version to 0.7.10.'],
      })
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]).toContain('the README version line is 0.7.9')
  })

  it('fails a version behind main', () => {
    const r = checkVersion(
      input({
        readme: readme('0.7.7'),
        mainReadme: readme('0.7.9'),
        added: ['- entry. Bumped version to 0.7.7.'],
      })
    )
    expect(r.ok).toBe(false)
  })

  it('fails when the version line is missing', () => {
    const r = checkVersion(
      input({
        readme: '# CrashMap\n',
        mainReadme: readme('0.7.8'),
        added: ['- entry. Bumped version to 0.7.9.'],
      })
    )
    expect(r.ok).toBe(false)
  })

  it('ignores a moved older entry (#276 moving the 0.7.8 entry of #271)', () => {
    const r = checkVersion({
      readme: readme('0.7.10'),
      mainReadme: readme('0.7.9'),
      baseReadme: readme('0.7.9'),
      added: ['- #271 entry. Bumped version to 0.7.8.', '- new entry. Bumped version to 0.7.10.'],
      removed: ['- #271 entry. Bumped version to 0.7.8.'],
    })
    expect(r).toEqual({ ok: true, note: 'version-check: ok (0.7.9 -> 0.7.10)' })
  })

  it('ignores a reworded older entry that keeps its claim', () => {
    const r = checkVersion({
      readme: readme('0.7.9'),
      mainReadme: readme('0.7.9'),
      baseReadme: readme('0.7.9'),
      added: ['- Fixed a typo. Bumped version to 0.7.8.'],
      removed: ['- Fixed a tpyo. Bumped version to 0.7.8.'],
    })
    expect(r).toEqual({ ok: true, note: 'version-check: no version bump in this PR' })
  })

  it('fails a changed version line with no claim when it is not ahead of main', () => {
    const r = checkVersion({
      readme: readme('0.7.9'),
      mainReadme: readme('0.7.9'),
      baseReadme: readme('0.7.8'),
      added: ['**Version:** 0.7.9', '- entry. Version 0.7.9.'],
      removed: ['**Version:** 0.7.8'],
    })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]).toContain('main is already at 0.7.9')
  })

  it('fails a conflict resolved by keeping the older version line', () => {
    const r = checkVersion({
      readme: readme('0.7.8'),
      mainReadme: readme('0.7.9'),
      baseReadme: readme('0.7.9'),
      added: ['**Version:** 0.7.8'],
      removed: ['**Version:** 0.7.9'],
    })
    expect(r.ok).toBe(false)
  })
})
