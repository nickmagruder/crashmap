// Which branch the CI scripts compare with: `GUARDS_BASE`, which ci.yml sets to `staging` on
// `restyle/*` branches and on `staging` itself, and `main` otherwise. Runs both scripts in a
// throwaway repo. Kept apart from change-guards.test.ts, which is a verbatim copy from clankers.

import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const VERSION_CHECK = resolve(import.meta.dirname, '../version-check.ts')
const GUARDS = resolve(import.meta.dirname, '../change-guards.ts')
const TIMEOUT = 30_000

let repo = ''

// Without the variables a hook or CI sets, which would point git or the scripts at the real repo.
// NODE_ENV is named because Next.js types require it.
const cleanEnv = {
  NODE_ENV: process.env.NODE_ENV,
  ...Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(GIT|GITHUB|GUARDS)_/i.test(name))
  ),
}

const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: repo, env: cleanEnv, stdio: 'pipe' })

function commit(file: string, content: string) {
  writeFileSync(join(repo, file), content)
  git('add', '.')
  git('commit', '--quiet', '--message', `Change ${file}`)
}

const readme = (version: string) =>
  `**Version:** ${version}\n\n- entry. Bumped version to ${version}.\n`

function run(script: string, env: Record<string, string> = {}) {
  const result = spawnSync(process.execPath, [script], {
    cwd: repo,
    env: { ...cleanEnv, ...env },
    encoding: 'utf8',
  })
  return { status: result.status, output: result.stdout + result.stderr }
}

const ASSERTING = 'expect(1).toBe(1)\n'
const EMPTIED = 'export {}\n'

// main is at 0.0.1 with two test files; staging is ahead, at 0.0.2 with one of them emptied, which
// the change guards report as a lost assertion; the restyle branch starts there.
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'ci-base-'))
  git('init', '--quiet', '--initial-branch=main')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.com')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'core.hooksPath', join(repo, 'no-hooks'))
  commit('old.test.ts', ASSERTING)
  commit('late.test.ts', ASSERTING)
  commit('README.md', readme('0.0.1'))
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
  git('switch', '--quiet', '--create', 'staging')
  commit('old.test.ts', EMPTIED)
  commit('README.md', readme('0.0.2'))
  git('update-ref', 'refs/remotes/origin/staging', 'HEAD')
  git('switch', '--quiet', '--create', 'restyle/x')
}, TIMEOUT)

afterEach(() => rmSync(repo, { recursive: true, force: true }))

describe('version-check.ts', () => {
  it(
    'compares with main when GUARDS_BASE is unset or empty',
    () => {
      const envs: Record<string, string>[] = [{}, { GUARDS_BASE: '' }]
      for (const env of envs) {
        const { status, output } = run(VERSION_CHECK, env)
        expect(output).toContain('ok (0.0.1 -> 0.0.2)')
        expect(status).toBe(0)
      }
    },
    TIMEOUT
  )

  it(
    'requires a version ahead of GUARDS_BASE',
    () => {
      commit('README.md', `${readme('0.0.2')}- another. Bumped version to 0.0.2.\n`)
      const stale = run(VERSION_CHECK, { GUARDS_BASE: 'staging' })
      expect(stale.output).toContain('staging is already at 0.0.2')
      expect(stale.status).toBe(1)

      commit('README.md', readme('0.0.3'))
      const ahead = run(VERSION_CHECK, { GUARDS_BASE: 'staging' })
      expect(ahead.output).toContain('ok (0.0.2 -> 0.0.3)')
      expect(ahead.status).toBe(0)
    },
    TIMEOUT
  )

  it.each(['staging', 'main'])(
    'skips a push to %s',
    (branch) => {
      // Detached, so only GITHUB_REF names the branch.
      git('switch', '--quiet', '--detach')
      const { status, output } = run(VERSION_CHECK, {
        GUARDS_BASE: branch,
        GITHUB_REF: `refs/heads/${branch}`,
      })
      expect(output).toContain(`on ${branch}, nothing to compare`)
      expect(status).toBe(0)
    },
    TIMEOUT
  )

  it(
    'skips a local run on the base branch itself',
    () => {
      git('switch', '--quiet', 'staging')
      const { status, output } = run(VERSION_CHECK, { GUARDS_BASE: 'staging' })
      expect(output).toContain('on staging, nothing to compare')
      expect(status).toBe(0)
    },
    TIMEOUT
  )

  it(
    'says so when the base branch is missing',
    () => {
      const { status, output } = run(VERSION_CHECK, { GUARDS_BASE: 'gone' })
      expect(output).toContain('no merge base with origin/gone')
      expect(status).toBe(1)
    },
    TIMEOUT
  )
})

describe('change-guards.ts', () => {
  it(
    'compares a restyle branch with staging, so what staging already has passes',
    () => {
      commit('new.ts', 'export const a = 1\n')
      const { status, output } = run(GUARDS, { GUARDS_BASE: 'staging' })
      expect(output).toContain('ok (1 changed lines)')
      expect(status).toBe(0)
    },
    TIMEOUT
  )

  it(
    'compares with main (origin/HEAD) when GUARDS_BASE is unset',
    () => {
      const { status, output } = run(GUARDS)
      expect(output).toContain('::error::old.test.ts: removes 1 assertion')
      expect(status).toBe(1)
    },
    TIMEOUT
  )

  it(
    'only warns on a push to staging',
    () => {
      git('switch', '--quiet', 'staging')
      commit('late.test.ts', EMPTIED)
      git('switch', '--quiet', '--detach')
      const { status, output } = run(GUARDS, {
        GUARDS_BASE: 'staging',
        GITHUB_REF: 'refs/heads/staging',
      })
      expect(output).toContain('::warning::late.test.ts: removes 1 assertion')
      expect(status).toBe(0)
    },
    TIMEOUT
  )
})
