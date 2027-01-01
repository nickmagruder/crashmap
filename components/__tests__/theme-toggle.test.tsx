// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from '@/components/theme-toggle'

const mocks = vi.hoisted(() => ({ setTheme: vi.fn() }))
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'light', setTheme: mocks.setTheme }),
}))

describe('ThemeToggle', () => {
  it('switches from light to dark', async () => {
    render(<ThemeToggle />)

    await userEvent.click(screen.getByRole('button', { name: 'Toggle theme' }))

    expect(mocks.setTheme).toHaveBeenCalledWith('dark')
  })
})
