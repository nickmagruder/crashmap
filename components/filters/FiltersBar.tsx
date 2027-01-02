'use client'

import { FilterBar } from '@/components/ui/filter-bar'
import { FilterControls } from '@/components/filters/FilterControls'
import { ExportButton } from '@/components/export/ExportButton'
import { useFilterContext } from '@/context/FilterContext'

/** The filters from the desktop width up: derailleur's filter bar, above the map. */
export function FiltersBar() {
  const { filterState } = useFilterContext()

  return (
    // Capped and scrollable: beside an open panel the bar wraps onto many rows. `relative` keeps
    // hidden text inside the scroll area (#234).
    <FilterBar
      label="Filters"
      className="relative max-h-[50%] shrink-0 items-start overflow-y-auto border-t-0 bg-background px-3"
    >
      <FilterControls inBar />
      <div className="ml-auto flex items-center gap-3 self-end">
        <p
          role="status"
          aria-live="polite"
          aria-atomic="true"
          // A fixed least width, so a changing count can't rewrap the bar and resize the map.
          className="min-w-[16ch] text-right text-sm text-muted-foreground tabular-nums"
        >
          {filterState.totalCount !== null && `${filterState.totalCount.toLocaleString()} crashes`}
        </p>
        <ExportButton />
      </div>
    </FilterBar>
  )
}
