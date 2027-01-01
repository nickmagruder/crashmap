// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { FilterControls } from '@/components/filters/FilterControls'

describe('FilterControls', () => {
  it('renders every filter group, in order', () => {
    const { container } = renderWithFilters(<FilterControls />)

    const names = Array.from(
      container.querySelectorAll('[role="group"], [role="radiogroup"]'),
      (group) => document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent
    )

    expect(names).toEqual(['Mode', 'Date', 'Severity', 'Location', 'Map Controls'])
  })
})
