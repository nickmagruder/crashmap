// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { FilterControls } from '@/components/filters/FilterControls'

describe('FilterControls', () => {
  it('renders every filter group, in order', () => {
    const { container } = renderWithFilters(<FilterControls />)

    const names = Array.from(
      container.querySelectorAll('fieldset, [role="group"], [role="radiogroup"]'),
      (group) => {
        const labelledBy = group.getAttribute('aria-labelledby')
        return labelledBy
          ? document.getElementById(labelledBy)?.textContent
          : group.querySelector('legend')?.textContent
      }
    )

    expect(names).toEqual(['Mode', 'Date', 'Severity', 'Location', 'Map Controls'])
  })
})
