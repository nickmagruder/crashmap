// CI step after the deploy hook: waits until the live site runs this push's
// commit, so Lighthouse and the smoke test don't check the previous build.
// Logic and tests: scripts/wait-for-deploy-rules.ts, scripts/__tests__/.

import { setTimeout as sleep } from 'node:timers/promises'
import {
  fetchIsNewer,
  fetchLiveCommit,
  parseCommit,
  waitForDeploy,
} from './wait-for-deploy-rules.ts'

const TIMEOUT_MINUTES = 20
const INTERVAL_SECONDS = 15

const env = (name: string): string => {
  const value = process.env[name]
  if (!value) {
    console.error(`wait-for-deploy: ${name} is not set`)
    process.exit(1)
  }
  return value
}

const siteUrl = process.env.SMOKE_URL ?? 'https://crashmap.io'
const expected = parseCommit({ commit: env('GITHUB_SHA') })
if (!expected) {
  console.error('wait-for-deploy: GITHUB_SHA is not a full commit SHA')
  process.exit(1)
}
const github = {
  apiUrl: env('GITHUB_API_URL'),
  repository: env('GITHUB_REPOSITORY'),
  token: env('GITHUB_TOKEN'),
}

const result = await waitForDeploy({
  expected,
  timeoutMs: TIMEOUT_MINUTES * 60_000,
  intervalMs: INTERVAL_SECONDS * 1000,
  getLiveCommit: () => fetchLiveCommit(fetch, siteUrl, Date.now()),
  isNewer: (live) => fetchIsNewer(fetch, github, expected, live),
  now: Date.now,
  sleep: (ms) => sleep(ms),
  log: (line) => console.log(`wait-for-deploy: ${line}`),
})

switch (result.outcome) {
  case 'live':
    console.log(`wait-for-deploy: ${siteUrl} is running ${expected}`)
    break
  case 'superseded':
    console.log(
      `::notice title=Deploy replaced by a newer one::${siteUrl} is running ${result.live}, a newer commit that contains ${expected}. The next jobs check that build.`
    )
    break
  case 'timeout':
    console.log(
      `::error title=Deploy not live::${siteUrl} did not run ${expected} within ${TIMEOUT_MINUTES} minutes; last saw ${result.lastSeen}. Check the deploy in Render. Lighthouse and the smoke test did not run.`
    )
    process.exit(1)
}
