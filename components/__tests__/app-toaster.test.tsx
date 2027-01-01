// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import { toast } from 'sonner'
import { describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/app-toaster'

vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'light' }) }))

describe('Toaster', () => {
  it('shows a toast that stays clickable over an open overlay', async () => {
    const { container } = render(<Toaster />)

    act(() => {
      toast('Saved')
    })

    await screen.findByText('Saved')
    expect(screen.getByRole('list').style.pointerEvents).toBe('auto')
    // Sonner sets the system font on its container; only an inline style beats it.
    expect(screen.getByRole('list').style.fontFamily).toBe('var(--font-sans), sans-serif')
    expect((await axe(container)).violations).toEqual([])
  })
})
