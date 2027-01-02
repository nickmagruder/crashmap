import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const workflow = readFileSync('.github/workflows/dependabot-auto-merge.yml', 'utf8')
const pattern = workflow.match(/const tooling = \/(.*)\/;/)?.[1]
const eligible = (name: string) => new RegExp(pattern ?? '(?!)').test(name)

describe('dependabot-auto-merge allow-list', () => {
  it.each(['@types/node', '@testing-library/react', 'vitest', 'eslint-config-next', 'prettier'])(
    'includes %s',
    (name) => {
      expect(eligible(name)).toBe(true)
    }
  )

  it.each([
    'prisma',
    'tailwindcss',
    '@tailwindcss/postcss',
    'typescript',
    'shadcn',
    'husky',
    'next',
  ])('leaves out %s', (name) => {
    expect(eligible(name)).toBe(false)
  })
})
