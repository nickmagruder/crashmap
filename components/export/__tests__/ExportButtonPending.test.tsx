// @vitest-environment jsdom
// Focus and repeat clicks need a DOM and the real button.
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExportButton } from '@/components/export/ExportButton'
import { initialState } from '@/context/FilterContext'

const mocks = vi.hoisted(() => ({ fetchCrashes: vi.fn(), severity: undefined as [] | undefined }))

vi.mock('@/context/FilterContext', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/context/FilterContext')>()
  return {
    ...original,
    useFilterContext: () => ({
      filterState: {
        ...original.initialState,
        dateFilter: { type: 'year', year: 2025 },
        // Every severity unchecked: the map loads nothing, so there's nothing to export
        ...(mocks.severity && { severity: mocks.severity, includeNoInjury: false }),
      },
    }),
  }
})
// Like Apollo's: loading from the click until the request settles, which here it never does.
vi.mock('@apollo/client/react', () => ({
  useLazyQuery: () => {
    const [loading, setLoading] = useState(false)
    const fetchCrashes = () => {
      setLoading(true)
      mocks.fetchCrashes()
      return new Promise(() => {})
    }
    return [fetchCrashes, { loading }]
  },
}))

afterEach(cleanup)

describe('ExportButton while exporting', () => {
  it.each(['icon', 'full'] as const)(
    'keeps focus, is aria-disabled and starts nothing else (%s)',
    async (variant) => {
      mocks.fetchCrashes.mockClear()
      expect(initialState.updateWithMovement).toBe(false)
      render(<ExportButton variant={variant} />)
      const button = screen.getByRole('button', { name: 'Export CSV' })
      expect(button.getAttribute('aria-disabled')).toBeNull()

      await userEvent.click(button)
      expect(document.activeElement).toBe(button)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.hasAttribute('disabled')).toBe(false)
      expect(button.querySelector('svg')?.classList).toContain('motion-safe:animate-spin')

      await userEvent.click(button)
      await userEvent.keyboard('{Enter}')
      expect(mocks.fetchCrashes).toHaveBeenCalledOnce()
    }
  )
  it('stays focusable when the filters stop matching anything mid-export', async () => {
    const { rerender } = render(<ExportButton />)
    const button = screen.getByRole('button', { name: 'Export CSV' })
    await userEvent.click(button)

    mocks.severity = []
    rerender(<ExportButton />)

    expect(button.hasAttribute('disabled')).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    mocks.severity = undefined
  })
})
