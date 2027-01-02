// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from '@/components/theme-toggle'

const mocks = vi.hoisted(() => ({ setTheme: vi.fn(), theme: 'system' }))
vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: mocks.theme, setTheme: mocks.setTheme }),
}))

function systemPrefers(scheme: 'light' | 'dark') {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' && scheme === 'dark',
  }))
}

describe('ThemeToggle', () => {
  beforeEach(() => {
    mocks.setTheme.mockClear()
    mocks.theme = 'system'
    systemPrefers('light')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each([
    { system: 'light', next: 'dark' },
    { system: 'dark', next: 'light' },
  ] as const)('goes from system to $next with a $system system', async ({ system, next }) => {
    systemPrefers(system)
    render(<ThemeToggle />)

    await userEvent.click(screen.getByRole('button', { name: 'Color mode: System' }))

    expect(mocks.setTheme).toHaveBeenCalledExactlyOnceWith(next)
  })

  it.each([
    { theme: 'light', name: 'Color mode: Light' },
    { theme: 'dark', name: 'Color mode: Dark' },
  ])('names a saved $theme mode', ({ theme, name }) => {
    mocks.theme = theme
    render(<ThemeToggle />)

    expect(screen.getByRole('button', { name })).not.toBeNull()
  })

  it('renders the same on the server whatever the saved mode', () => {
    const server = renderToString(<ThemeToggle />)
    mocks.theme = 'dark'

    expect(renderToString(<ThemeToggle />)).toBe(server)
    expect(server).toContain('title="Color mode: System"')
  })

  it('has no axe violations', async () => {
    const { container } = render(<ThemeToggle />)

    expect((await axe(container)).violations).toEqual([])
  })
})
