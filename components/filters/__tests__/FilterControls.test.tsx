// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { FilterControls } from '@/components/filters/FilterControls'

describe('FilterControls', () => {
  it('renders every filter group, in order', () => {
    const { container } = renderWithFilters(<FilterControls />)

    const names = Array.from(container.querySelectorAll('fieldset, [role="group"]'), (group) => {
      const labelledBy = group.getAttribute('aria-labelledby')
      return labelledBy
        ? document.getElementById(labelledBy)?.textContent
        : group.querySelector('legend')?.textContent
    })

    expect(names).toEqual(['Date', 'Severity', 'Location', 'Map Controls'])
    // The mode select is not a group, and comes before all of them.
    const mode = screen.getByRole('combobox', { name: 'Mode' })
    const date = screen.getByRole('group', { name: 'Date' })
    expect(mode.compareDocumentPosition(date)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
