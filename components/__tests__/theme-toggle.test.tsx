// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from '@/components/theme-toggle'

const mocks = vi.hoisted(() => ({ setTheme: vi.fn(), resolvedTheme: 'light' }))
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: mocks.resolvedTheme, setTheme: mocks.setTheme }),
}))

describe('ThemeToggle', () => {
  beforeEach(() => {
    mocks.setTheme.mockClear()
  })

  it.each([
    { from: 'light', to: 'dark' },
    { from: 'dark', to: 'light' },
  ])('switches from $from to $to', async ({ from, to }) => {
    mocks.resolvedTheme = from
    render(<ThemeToggle />)

    await userEvent.click(screen.getByRole('button', { name: 'Toggle theme' }))

    expect(mocks.setTheme).toHaveBeenCalledWith(to)
  })

  it('has no axe violations', async () => {
    const { container } = render(<ThemeToggle />)

    expect((await axe(container)).violations).toEqual([])
  })
})
